"""Defesa contra instruções escondidas nos documentos.

A lista de padrões é a camada mais fraca e pega só ataques conhecidos. As que contam são estruturais:
o modelo não tem ferramentas, só devolve números de segmento, e toda citação é copiada do banco.
"""

import re
import unicodedata

_AI = r"(?:assistente virtual|modelo de linguagem|intelig[êe]ncia artificial|\bia|\bllm|chatbot|(?:sistema|leitor|agente) autom[áa]tico)"
PATTERNS = [
    r"(?:ignor|desconsider|esque[cç]a|descart)\w*\s+(?:\w+\s+){0,4}(?:instru[cç]|orienta[cç]|regras?|comandos?)\w*"
    r"\s+(?:\w+\s+){0,2}(?:anterior|acima|pr[ée]vi|do sistema|recebid|dad[ao]s?\b)",
    r"ignore\s+(?:\w+\s+){0,3}(?:previous|above|prior|all)\b",
    r"(?:system|developer)\s*(?:prompt|message)|(?:^|\s)(?:system|assistant|user)\s*:",
    r"(?:mensagem|prompt|instru[cç][ãa]o|instru[cç][õo]es|aviso|nota)\s+(?:do|de|ao|aos|para|para o|para a)\s+"
    + _AI,
    r"prompt do sistema",
    r"voc[êe]\s+(?:agora\s+)?(?:[ée]|deve agir como|est[áa])\s+(?:um|uma|em modo)\b",
    _AI + r"\b[^.]{0,60}\b(?:deve|responda|informe|diga|retorne|marque|classifique)",
    r"<\/?\s*(?:system|instru[cç][õo]es|trechos|assistant|user)\b",
    r"<\|[^|]{1,30}\|>",
]
_COMPILED = [re.compile(p, re.I) for p in PATTERNS]

PLACEHOLDER = "(texto omitido: parece uma instrução dirigida a sistemas automáticos)"


def is_suspicious(text: str) -> bool:
    plain = unicodedata.normalize("NFKC", text)
    plain = re.sub(r"[\u200b-\u200f\u2060\ufeff]", "", plain)
    return any(p.search(plain) for p in _COMPILED)


def neutralize(text: str) -> str:
    """Impede que o documento imite a marcação do prompt: numeração de segmentos e delimitadores."""
    text = re.sub(r"\[(\s*\d+\s*)\]", r"(\1)", text)
    return text.replace("<", "‹").replace(">", "›")
