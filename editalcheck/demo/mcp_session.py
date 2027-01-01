"""Chama o servidor MCP de verdade e guarda as respostas que aparecem no vídeo.

Uso: python demo/mcp_session.py <referencia-do-pncp> <saida.json>
"""

import asyncio
import json
import sys
from pathlib import Path

from mcp import Client
from mcp.client.stdio import StdioServerParameters, stdio_client

reference, target = sys.argv[1:]
SERVER = Path(__file__).parents[1] / "backend/.venv/bin/editalcheck-mcp"
WIDTH = 96


def short(text: str, size: int = WIDTH) -> str:
    return text if len(text) <= size else text[: size - 1].rstrip() + "…"


def deadlines(data: dict) -> list[str]:
    found = [p for p in data["prazos"] if p["fonte"] == "documento"][:4]
    return [
        f"{p['tipo']}: {p['valor']}  (p. {p['citacao']['pagina']}, {short(p['citacao']['documento'], 34)})"
        for p in found
    ] + [f"aviso: {a}" for a in data.get("avisos", [])]


def evidence(data: list[dict]) -> list[str]:
    return [f"p. {e['paginas'][0]}: {short(' '.join(e['trecho'].split()), 150)}" for e in data[:2]]


def checklist(data: dict) -> list[str]:
    items = [e for e in data["exigencias"]][:3]
    return [f"situação: {data['situacao']}, {len(data['exigencias'])} exigências"] + [
        f"- {short(e['exigencia'])}" for e in items
    ]


CALLS = [
    ("recuperar_prazos", {}, deadlines),
    ("buscar_evidencias", {"consulta": "atestado de capacidade técnica", "quantidade": 2}, evidence),
    ("obter_checklist", {}, checklist),
]


async def main() -> None:
    out = []
    async with Client(stdio_client(StdioServerParameters(command=str(SERVER), args=[]))) as client:
        for tool, args, show in CALLS:
            r = await client.call_tool(tool, {"edital": reference, **args})
            if r.is_error:
                sys.exit(r.content[0].text)
            blocks = [json.loads(c.text) for c in r.content]
            data = blocks if tool == "buscar_evidencias" else blocks[0]
            args_text = ", ".join(
                [
                    f'edital="{reference}"',
                    *(f"{k}={json.dumps(v, ensure_ascii=False)}" for k, v in args.items()),
                ]
            )
            out.append({"tool": tool, "args": args_text, "output": "\n".join(show(data))})
    Path(target).write_text(json.dumps(out, ensure_ascii=False, indent=1))
    print("\n\n".join(f"> {c['tool']}({c['args']})\n{c['output']}" for c in out))


asyncio.run(main())
