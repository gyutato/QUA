#!/usr/bin/env python3
"""Claude Code session transcript를 압축 timeline으로 출력한다.

transcript는 공개 문서가 없는 내부 형식이라, 모르는 레코드 타입이나 필드는 건너뛴다.
표준 라이브러리만 쓰므로 `python3 -I`로 실행할 수 있다.

사용법:
    python3 -I timeline.py <session-id | transcript.jsonl> [--project-dir DIR]
        [--user-chars N] [--chars N]
"""

import argparse
import glob
import json
import os
import re
import sys
from datetime import datetime

PROJECTS_ROOT = os.path.expanduser("~/.claude/projects")

# (assistant usage 키, cost-state modelUsage 키, 출력 이름)
TOKEN_KEYS = (
    ("input_tokens", "inputTokens", "in"),
    ("cache_creation_input_tokens", "cacheCreationInputTokens", "cache_write"),
    ("cache_read_input_tokens", "cacheReadInputTokens", "cache_read"),
    ("output_tokens", "outputTokens", "out"),
)

# 레코드가 어느 세션에서 나왔는지 담는 필드.
SESSION_KEYS = ("sessionId", "session_id", "requestSessionId")

# 사용자가 직접 실행한 slash command(/plugin 등)와 그 출력. 모델에게 보낸 발화가 아니다.
COMMAND_NAME = re.compile(r"<command-name>(.*?)</command-name>", re.S)
COMMAND_ARGS = re.compile(r"<command-args>(.*?)</command-args>", re.S)
LOCAL_OUTPUT = re.compile(r"<local-command-(?:stdout|stderr)>(.*?)</local-command-(?:stdout|stderr)>", re.S)

FROM_NAME = re.compile(r'from-name="([^"]*)"')

# tool 입력 요약에 쓸 키. 목록에 없는 tool은 입력 JSON 전체를 잘라 쓴다.
SUMMARY_KEYS = {
    "Bash": ("command",),
    "Read": ("file_path",),
    "Write": ("file_path",),
    "Edit": ("file_path",),
    "NotebookEdit": ("notebook_path",),
    "Grep": ("pattern", "path"),
    "Glob": ("pattern", "path"),
    "WebSearch": ("query",),
    "WebFetch": ("url",),
    "ToolSearch": ("query",),
    "Skill": ("skill", "args"),
    "SendMessage": ("to", "summary"),
    "SubagentHandback": ("message",),
    "Agent": ("subagent_type", "description", "model", "run_in_background", "isolation"),
}


def squash(text, limit):
    """공백을 한 칸으로 줄이고 limit 글자에서 자른다."""
    text = re.sub(r"\s+", " ", str(text)).strip()
    if limit > 0 and len(text) > limit:
        return text[:limit] + "..."
    return text


def parse_ts(value):
    if not isinstance(value, str):
        return None
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00")).astimezone()
    except ValueError:
        return None


def fmt_duration(seconds):
    seconds = int(seconds)
    h, rest = divmod(seconds, 3600)
    m, s = divmod(rest, 60)
    return f"{h}h{m:02d}m{s:02d}s" if h else f"{m}m{s:02d}s"


def read_jsonl(path):
    records, bad = [], 0
    with open(path, encoding="utf-8", errors="replace") as f:
        for line in f:
            line = line.strip()
            if not line:
                continue
            try:
                rec = json.loads(line)
            except ValueError:
                bad += 1
                continue
            if isinstance(rec, dict):
                records.append(rec)
            else:
                bad += 1
    return records, bad


def resolve_transcript(target, project_dir):
    if target.endswith(".jsonl") or os.path.isfile(target):
        if os.path.isfile(target):
            return os.path.abspath(target)
        sys.exit(f"transcript를 찾지 못했다: {target}")
    if project_dir is not None:
        # 직접 준 폴더에 없으면 다른 폴더를 뒤지지 않는다.
        path = os.path.join(project_dir, target + ".jsonl")
        if os.path.isfile(path):
            return path
        sys.exit(f"transcript를 찾지 못했다: {path}")
    # Claude Code는 작업 폴더 경로의 영숫자가 아닌 문자를 '-'로 바꿔 폴더 이름을 만든다.
    path = os.path.join(PROJECTS_ROOT, re.sub(r"[^A-Za-z0-9]", "-", os.getcwd()), target + ".jsonl")
    if os.path.isfile(path):
        return path
    found = glob.glob(os.path.join(PROJECTS_ROOT, "*", target + ".jsonl"))
    if len(found) == 1:
        return found[0]
    sys.exit(f"transcript를 찾지 못했다: {path}")


def local_command(text):
    """slash command나 그 출력이면 (줄 종류, 보여 줄 문자열)을, 아니면 None을 돌려준다."""
    head = text.lstrip()
    if head.startswith(("<command-name>", "<command-message>")):
        name = COMMAND_NAME.search(text)
        args = COMMAND_ARGS.search(text)
        return "CMD", f"{name.group(1) if name else '?'} {args.group(1) if args else ''}"
    output = LOCAL_OUTPUT.match(head)
    if output:
        return "CMD-OUT", output.group(1)
    return None


def blocks(message):
    content = message.get("content") if isinstance(message, dict) else None
    if isinstance(content, str):
        return [{"type": "text", "text": content}]
    if isinstance(content, list):
        return [b for b in content if isinstance(b, dict)]
    return []


class Stream:
    """transcript 파일 하나(메인 세션 또는 subagent 하나)."""

    def __init__(self, path, label, meta=None, session_id=None):
        self.path = path
        self.label = label
        self.meta = meta or {}
        self.records, self.bad = read_jsonl(path)
        self.parent, self.copied = None, 0
        if session_id:
            self.drop_copied(session_id)
        self.lines = []
        self.tokens = {}  # model -> [in, cache_write, cache_read, out, responses]
        stamps = [t for t in (parse_ts(r.get("timestamp")) for r in self.records) if t]
        self.start = min(stamps) if stamps else None
        self.end = max(stamps) if stamps else None

    def drop_copied(self, session_id):
        # fork한 세션은 부모 세션의 레코드를 파일 앞부분에 그대로 복사해 둔다. 복사된 레코드 중
        # 사람이 입력한 발화에는 session id 필드가 아예 없어서 레코드 하나씩은 가를 수 없다.
        # 그래서 다른 세션 id가 마지막으로 나오는 레코드까지를 복사된 앞부분으로 보고 떼어 낸다.
        last = -1
        for i, r in enumerate(self.records):
            for key in SESSION_KEYS:
                value = r.get(key)
                if isinstance(value, str) and value != session_id:
                    last, self.parent = i, value
        if last >= 0:
            # 파일 머리의 메타 레코드는 빼고, uuid가 있는 대화 레코드만 센다.
            self.copied = sum(1 for r in self.records[: last + 1] if r.get("uuid"))
            self.records = self.records[last + 1:]

    def span(self):
        if not self.start:
            return "시각 없음"
        return (f"{self.start:%H:%M:%S}~{self.end:%H:%M:%S} "
                f"({fmt_duration((self.end - self.start).total_seconds())})")


class Timeline:
    def __init__(self, main_path, user_chars, chars):
        self.user_chars = user_chars
        self.chars = chars
        self.main = Stream(main_path, "M", session_id=os.path.basename(main_path)[: -len(".jsonl")])
        self.agents = self.load_agents(main_path)
        # Agent tool_use id와 subagent id를 label(A1, A2, ...)에 잇는다.
        self.by_tool_use = {}
        self.by_agent_id = {}
        for s in self.agents:
            if s.meta.get("toolUseId"):
                self.by_tool_use[s.meta["toolUseId"]] = s.label
            self.by_agent_id[s.agent_id] = s.label
        self.human_turns = 0
        self.skipped = 0

    @staticmethod
    def load_agents(main_path):
        sub_dir = os.path.join(main_path[: -len(".jsonl")], "subagents")
        streams = []
        for path in glob.glob(os.path.join(sub_dir, "agent-*.jsonl")):
            meta = {}
            try:
                with open(path[: -len(".jsonl")] + ".meta.json", encoding="utf-8") as f:
                    meta = json.load(f)
            except (OSError, ValueError):
                pass
            s = Stream(path, "", meta if isinstance(meta, dict) else {})
            s.agent_id = os.path.basename(path)[len("agent-"): -len(".jsonl")]
            streams.append(s)
        streams.sort(key=lambda s: (s.start is None, s.start or 0))
        for i, s in enumerate(streams, 1):
            s.label = f"A{i}"
        return streams

    def tool_errors(self, stream):
        errors = {}
        for r in stream.records:
            if r.get("type") != "user":
                continue
            for b in blocks(r.get("message")):
                if b.get("type") == "tool_result" and b.get("is_error"):
                    content = b.get("content")
                    if isinstance(content, list):
                        content = " ".join(str(c.get("text", "")) for c in content if isinstance(c, dict))
                    errors[b.get("tool_use_id")] = squash(content, 60)
        return errors

    def add(self, stream, ts, kind, text):
        stamp = f"{ts:%H:%M:%S}" if ts else "--:--:--"
        stream.lines.append((stamp, kind, text))

    def message_kind(self, stream, origin, is_meta, first_text, text):
        kind = origin.get("kind") if isinstance(origin, dict) else None
        if kind == "human":
            return "USER"
        if kind:
            sender = origin.get("from")
            if sender in self.by_agent_id:
                sender = self.by_agent_id[sender]
            else:
                # 세션 간 메시지는 from이 소켓 경로라, 메시지 머리의 from-name이 있으면 그걸 쓴다.
                name = FROM_NAME.search(text[:500])
                sender = name.group(1) if name else sender
            return f"MSG({kind} {sender})" if sender else f"MSG({kind})"
        if stream is not self.main:
            return "PROMPT" if first_text else "MSG"
        return "MSG" if is_meta else "USER"

    def render(self, stream):
        errors = self.tool_errors(stream)
        seen_responses = set()
        first_text = True
        for r in stream.records:
            try:
                self.render_record(stream, r, errors, seen_responses, first_text)
                if r.get("type") == "user" and not any(
                        b.get("type") == "tool_result" for b in blocks(r.get("message"))):
                    first_text = False
            except Exception:  # 형식이 바뀐 레코드 하나 때문에 전체가 멈추지 않게 한다.
                self.skipped += 1

    def render_record(self, stream, r, errors, seen_responses, first_text):
        rtype = r.get("type")
        ts = parse_ts(r.get("timestamp"))
        if rtype == "assistant":
            msg = r.get("message") or {}
            self.count_tokens(stream, r, msg, seen_responses)
            for b in blocks(msg):
                if b.get("type") == "text" and str(b.get("text", "")).strip():
                    self.add(stream, ts, "SAY", squash(b["text"], self.chars))
                elif b.get("type") == "tool_use":
                    self.add(stream, ts, "TOOL", self.tool_line(b, errors))
        elif rtype == "user":
            parts = blocks(r.get("message"))
            if any(b.get("type") == "tool_result" for b in parts):
                return
            text = " ".join(str(b.get("text", "")) for b in parts if b.get("type") == "text")
            if not text.strip():
                return
            # 직접 실행한 slash command와 그 출력, context compaction 요약은 origin 없이 기록된다.
            # 사용자 turn으로 세지 않는다.
            if r.get("isCompactSummary"):
                self.add(stream, ts, "MSG(compact)", squash(text, self.chars))
                return
            command = None if isinstance(r.get("origin"), dict) else local_command(text)
            if command:
                self.add(stream, ts, command[0], squash(command[1], self.chars))
                return
            kind = self.message_kind(stream, r.get("origin"), r.get("isMeta"), first_text, text)
            self.emit_message(stream, ts, kind, text)
        elif rtype == "attachment":
            # 작업 도중 들어온 사용자 발화와 subagent hand-back은 queued_command attachment로만 남는다.
            att = r.get("attachment")
            if (isinstance(att, dict) and att.get("type") == "queued_command"
                    and isinstance(att.get("prompt"), str)):
                kind = self.message_kind(stream, att.get("origin"), att.get("isMeta"), False, att["prompt"])
                self.emit_message(stream, ts, kind, att["prompt"])

    def emit_message(self, stream, ts, kind, text):
        if kind == "USER" and stream is self.main:
            self.human_turns += 1
        limit = self.user_chars if kind in ("USER", "PROMPT") else self.chars
        self.add(stream, ts, kind, squash(text, limit))

    def tool_line(self, block, errors):
        name = block.get("name", "?")
        data = block.get("input") if isinstance(block.get("input"), dict) else {}
        keys = SUMMARY_KEYS.get(name)
        if keys:
            parts = []
            for k in keys:
                if k in data:
                    v = data[k]
                    parts.append(v if isinstance(v, str) else f"{k}={v}")
            summary = " | ".join(parts)
        else:
            summary = json.dumps(data, ensure_ascii=False)
        line = f"{name}  {squash(summary, self.chars)}"
        if block.get("id") in self.by_tool_use:
            line += f" -> {self.by_tool_use[block['id']]}"
        if block.get("id") in errors:
            line += f" [error: {errors[block['id']]}]"
        return line

    @staticmethod
    def count_tokens(stream, r, msg, seen):
        # 응답 하나가 content 블록마다 여러 레코드로 기록되고 같은 usage가 반복되므로 message.id로 한 번만 센다.
        rid = msg.get("id") or r.get("requestId") or r.get("uuid")
        usage = msg.get("usage")
        model = msg.get("model")
        if rid in seen or not isinstance(usage, dict) or not model or model.startswith("<"):
            return
        seen.add(rid)
        acc = stream.tokens.setdefault(model, [0, 0, 0, 0, 0])
        for i, (key, _, _) in enumerate(TOKEN_KEYS):
            value = usage.get(key)
            acc[i] += value if isinstance(value, int) else 0
        acc[4] += 1

    @staticmethod
    def token_text(values):
        return " / ".join(f"{name} {v:,}" for (_, _, name), v in zip(TOKEN_KEYS, values))

    def model_lines(self, tokens):
        return [f"{model}: {self.token_text(acc)} (응답 {acc[4]})\n" for model, acc in sorted(tokens.items())]

    def turn_seconds(self):
        total = 0
        for r in self.main.records:
            if r.get("type") == "system" and r.get("subtype") == "turn_duration":
                if isinstance(r.get("durationMs"), (int, float)):
                    total += r["durationMs"] / 1000
        return total

    def cost_lines(self):
        """마지막 cost-state 기록을 총액 한 줄과 모델별 줄로 돌려준다. transcript 합계와 나란히 보기 위한 것이다."""
        cost = None
        for r in self.main.records:
            if r.get("type") == "cost-state" and isinstance(r.get("totalCostUSD"), (int, float)):
                cost = r
        if cost is None:
            return []
        lines = [f"\n## harness cost-state 기록: ${cost['totalCostUSD']:.2f} (transcript 밖의 호출도 포함된다)\n"]
        usage = cost.get("modelUsage")
        for model, u in sorted(usage.items() if isinstance(usage, dict) else []):
            if not isinstance(u, dict):
                continue
            values = [u.get(key) if isinstance(u.get(key), int) else 0 for _, key, _ in TOKEN_KEYS]
            usd = u.get("costUSD")
            usd = f"${usd:.2f}, " if isinstance(usd, (int, float)) else ""
            lines.append(f"{model}: {usd}{self.token_text(values)}\n")
        return lines

    def write(self, out):
        for s in [self.main] + self.agents:
            self.render(s)

        session_id = os.path.basename(self.main.path)[: -len(".jsonl")]
        cwd = next((r["cwd"] for r in self.main.records if isinstance(r.get("cwd"), str)), "?")
        w = out.write
        w(f"# session {session_id}\n")
        w(f"cwd: {cwd}\n")
        if self.main.parent:
            w(f"부모 세션 {self.main.parent}에서 복사된 레코드 {self.main.copied}개 제외\n")
        if self.main.start:
            tz = self.main.start.strftime("%Z") or self.main.start.strftime("%z")
            w(f"시간: {self.main.start:%Y-%m-%d %H:%M:%S}~{self.main.end:%H:%M:%S} {tz}, "
              f"경과 {fmt_duration((self.main.end - self.main.start).total_seconds())}")
            busy = self.turn_seconds()
            w(f" (turn_duration 합 {fmt_duration(busy)})\n" if busy else "\n")
        w(f"사용자 turn: {self.human_turns}\n")
        w(f"subagent: {len(self.agents)}\n")
        bad = self.main.bad + sum(s.bad for s in self.agents)
        if bad or self.skipped:
            w(f"건너뛴 줄: JSON 아님 {bad}, 해석 실패 {self.skipped}\n")

        w("\n## 모델별 token (message.id로 중복 제거)\n")
        totals = {}
        for s in [self.main] + self.agents:
            for model, acc in s.tokens.items():
                t = totals.setdefault(model, [0, 0, 0, 0, 0])
                for i in range(5):
                    t[i] += acc[i]
        out.writelines(self.model_lines(totals))
        out.writelines(self.cost_lines())

        w("\n## timeline (M: 메인 세션, A<n>: subagent)\n")
        self.write_lines(out, self.main)
        for s in self.agents:
            m = s.meta
            w(f"\n### {s.label} {m.get('agentType', '?')}: {m.get('description', '')}\n")
            w(f"model {m.get('model', '?')}, {m.get('requestShape', '?')}, "
              f"spawnDepth {m.get('spawnDepth', '?')}, {s.span()}\n")
            out.writelines(self.model_lines(s.tokens))
            self.write_lines(out, s)

    @staticmethod
    def write_lines(out, stream):
        for i, (stamp, kind, text) in enumerate(stream.lines, 1):
            out.write(f"{stream.label}.{i} {stamp} {kind} {text}\n")


def main():
    parser = argparse.ArgumentParser(description="Claude Code transcript를 압축 timeline으로 출력한다.")
    parser.add_argument("session", help="session id 또는 transcript(.jsonl) 경로")
    parser.add_argument("--project-dir",
                        help="transcript가 있는 폴더 (기본: 현재 작업 폴더에서 추정, ~/.claude/projects/<slug>)")
    parser.add_argument("--user-chars", type=int, default=300,
                        help="사용자 발화와 subagent prompt를 자르는 길이 (기본 300, 0이면 자르지 않음)")
    parser.add_argument("--chars", type=int, default=120,
                        help="tool 입력, 응답 텍스트, 그 밖의 메시지를 자르는 길이 (기본 120, 0이면 자르지 않음)")
    args = parser.parse_args()

    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    path = resolve_transcript(args.session, args.project_dir)
    try:
        Timeline(path, args.user_chars, args.chars).write(sys.stdout)
        sys.stdout.flush()
    except BrokenPipeError:
        # `| head`처럼 출력을 일부만 읽어도 traceback을 남기지 않는다.
        os.dup2(os.open(os.devnull, os.O_WRONLY), sys.stdout.fileno())


if __name__ == "__main__":
    main()
