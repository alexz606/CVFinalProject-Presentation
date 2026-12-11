#!/usr/bin/env python3
"""Validate the agent team: .claude/agents, .claude/skills and docs/expert-roster.md agree.

Checks (rules from the Claude Code subagent and skills docs):
- every agent/skill file starts with '---' frontmatter that parses as YAML
- agents have `name` (no ':', not starting with '-') and `description`
- every name in an agent's `skills:` exists as .claude/skills/<name>/SKILL.md, max 32 per agent
- no preloaded skill sets disable-model-invocation: true (it could not be preloaded)
- each agent's skills == the skills whose metadata lists it as owner or shared-by
- only the orchestrator has the Agent tool (experts hand off through the orchestrator)
- the owner/shared-by of every skill matches the roster tables in docs/expert-roster.md
- every agent has model: opus|sonnet|haiku and a "## Personality" section with its first name,
  and docs/agent-brains.md lists the same agent, name and model
- every agent has a "## Before you answer" section naming knowledge/<name>/, and that folder has docs/ and examples/
Run: python3 scripts/validate_team.py   (needs PyYAML: pip install pyyaml)
"""
import os, re, sys
import yaml

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
errors = []

def frontmatter(path):
    text = open(path, encoding="utf-8").read()
    if not text.startswith("---\n"):
        errors.append(f"{path}: frontmatter must start on line 1"); return {}
    end = text.find("\n---", 4)
    try:
        return yaml.safe_load(text[4:end]) or {}
    except yaml.YAMLError as e:
        errors.append(f"{path}: YAML error {e}"); return {}

# skills
skills = {}
sk_root = os.path.join(ROOT, ".claude", "skills")
for d in sorted(os.listdir(sk_root)):
    p = os.path.join(sk_root, d, "SKILL.md")
    if not os.path.isfile(p):
        errors.append(f"{sk_root}/{d}: missing SKILL.md"); continue
    fm = frontmatter(p)
    name = fm.get("name", d)
    if name != d: errors.append(f"{p}: name '{name}' differs from folder '{d}'")
    desc = fm.get("description", "")
    if not desc: errors.append(f"{p}: missing description")
    if len(desc + fm.get("when_to_use", "")) > 1536: errors.append(f"{p}: description over 1536 chars")
    if re.search(r"[<>]", name): errors.append(f"{p}: name has < or >")
    skills[name] = fm

# agents
agents = {}
ag_root = os.path.join(ROOT, ".claude", "agents")
for f in sorted(os.listdir(ag_root)):
    if not f.endswith(".md"): continue
    p = os.path.join(ag_root, f); fm = frontmatter(p)
    name = fm.get("name")
    if not name or ":" in name or name.startswith("-"): errors.append(f"{p}: bad or missing name"); continue
    if not fm.get("description"): errors.append(f"{p}: missing description")
    agents[name] = fm
    body = open(p, encoding="utf-8").read().split("\n---", 1)[1]
    if not re.search(r"^## Before you answer$", body, re.M) or f"knowledge/{name}/" not in body:
        errors.append(f"{p}: needs a '## Before you answer' section naming knowledge/{name}/")
    if fm.get("model") not in ("opus", "sonnet", "haiku"):
        errors.append(f"agent {name}: model must be opus, sonnet or haiku (got {fm.get('model')!r})")
    pm = re.search(r"^## Personality\n\nYour name is \*\*(\w+)\*\*", body, re.M)
    if not pm: errors.append(f"agent {name}: needs a '## Personality' section starting 'Your name is **Name**'")
    else: fm["_first_name"] = pm.group(1)
    for sub in ("docs", "examples"):
        if not os.path.isdir(os.path.join(ROOT, "knowledge", name, sub)):
            errors.append(f"agent {name}: knowledge/{name}/{sub}/ missing")

for name, fm in agents.items():
    listed = fm.get("skills") or []
    if len(listed) > 32: errors.append(f"agent {name}: {len(listed)} skills (max 32 preloaded)")
    for s in listed:
        if s not in skills: errors.append(f"agent {name}: skill '{s}' not found")
        elif skills[s].get("disable-model-invocation") is True:
            errors.append(f"agent {name}: skill '{s}' has disable-model-invocation and cannot be preloaded")
    expected = sorted(s for s, m in skills.items()
                      if (m.get("metadata") or {}).get("owner") == name
                      or name in ((m.get("metadata") or {}).get("shared-by") or []))
    if sorted(listed) != expected:
        errors.append(f"agent {name}: skills {sorted(set(listed) ^ set(expected))} differ from skill metadata")
    tools = [t.strip().split("(")[0] for t in str(fm.get("tools", "")).split(",")]
    has_agent = "Agent" in tools
    if name == "orchestrator" and not has_agent: errors.append("orchestrator must have the Agent tool")
    if name != "orchestrator" and has_agent: errors.append(f"agent {name}: experts must not have the Agent tool")

for line in open(os.path.join(ROOT, "CLAUDE.md"), encoding="utf-8"):
    if line.startswith("| `") and line.count("|") != 4: errors.append(f"CLAUDE.md team table: malformed row {line.strip()[:60]}")
brains = {}
for line in open(os.path.join(ROOT, "docs", "agent-brains.md"), encoding="utf-8"):
    m = re.match(r"\| `([\w-]+)` \| (\w+) \| (\w+) \|", line)
    if m: brains[m.group(1)] = (m.group(2), m.group(3))
if set(brains) != set(agents): errors.append(f"docs/agent-brains.md: agents {sorted(set(brains) ^ set(agents))} differ from .claude/agents")
for name, fm in agents.items():
    if name in brains and brains[name] != (fm.get("_first_name"), fm.get("model")):
        errors.append(f"docs/agent-brains.md: {name} is {brains[name]}, agent file says {(fm.get('_first_name'), fm.get('model'))}")
names = [fm.get("_first_name") for fm in agents.values()]
if len(set(names)) != len(names): errors.append("two agents share a first name")

for s, m in skills.items():
    md = m.get("metadata") or {}
    for a in [md.get("owner")] + list(md.get("shared-by") or []):
        if a not in agents: errors.append(f"skill {s}: unknown agent '{a}'")

# roster tables: | A1 | Skill | owner | shared by |
alias = {"orch": "orchestrator", "Sable": "ui-designer-apple-liquid-glass", "Wren": "ux-designer-apple-hig"}
roster = open(os.path.join(ROOT, "docs", "expert-roster.md"), encoding="utf-8").read()
by_rid = {(m.get("metadata") or {}).get("roster-id"): s for s, m in skills.items()}
def agent_ids(cell):
    out = []
    for part in re.split(r",", cell):
        part = re.sub(r"\(.*?\)", "", part).strip()
        if part and part != "—": out.append(alias.get(part, part))
    return out
seen = set()
for line in roster.splitlines():
    m = re.match(r"\|\s*([A-I]\d)\s*\|[^|]*\|\s*([^|]+)\|\s*([^|]+)\|\s*$", line)
    if not m: continue
    rid, owner, sharers = m.group(1), agent_ids(m.group(2))[0], agent_ids(m.group(3))
    seen.add(rid)
    s = by_rid.get(rid)
    if not s: errors.append(f"roster {rid}: no skill with roster-id {rid}"); continue
    md = skills[s]["metadata"]
    if md.get("owner") != owner: errors.append(f"roster {rid} ({s}): owner {owner} != {md.get('owner')}")
    if sorted(sharers) != sorted(md.get("shared-by") or []):
        errors.append(f"roster {rid} ({s}): shared-by {sorted(sharers)} != {sorted(md.get('shared-by') or [])}")
for rid in by_rid:
    if rid not in seen: errors.append(f"skill roster-id {rid} not in docs/expert-roster.md tables")

if errors:
    print("\n".join("ERROR " + e for e in errors)); sys.exit(1)
print(f"OK: {len(agents)} agents, {len(skills)} skills, roster consistent, knowledge folders wired, models and names match docs/agent-brains.md")
