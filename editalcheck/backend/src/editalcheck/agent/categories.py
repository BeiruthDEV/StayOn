"""O que o checklist procura. As consultas usam o vocabulário da Lei 14.133 e dos modelos da AGU."""

from dataclasses import dataclass


@dataclass(frozen=True)
class Category:
    key: str
    label: str
    goal: str
    queries: tuple[str, ...]


CATEGORIES = [
    Category(
        "habilitacao_juridica",
        "Habilitação jurídica",
        "documentos de constituição da empresa e de representação legal",
        (
            "habilitação jurídica ato constitutivo estatuto contrato social registro comercial",
            "procuração documento de identidade do representante legal",
        ),
    ),
    Category(
        "fiscal_trabalhista",
        "Regularidade fiscal e trabalhista",
        "certidões e provas de regularidade fiscal, social e trabalhista",
        (
            "regularidade fiscal social e trabalhista certidão negativa de débitos FGTS",
            "prova de inscrição no CNPJ e cadastro de contribuintes estadual ou municipal",
        ),
    ),
    Category(
        "economico_financeira",
        "Qualificação econômico-financeira",
        "balanço, índices, patrimônio líquido e certidão de falência",
        (
            "qualificação econômico-financeira balanço patrimonial índices de liquidez geral corrente solvência",
            "certidão negativa de falência patrimônio líquido mínimo",
        ),
    ),
    Category(
        "qualificacao_tecnica",
        "Qualificação técnica",
        "atestados, certificações, registros e equipe exigidos para habilitação",
        (
            "qualificação técnica atestado de capacidade técnica quantitativo mínimo",
            "certificação técnica do fabricante profissional responsável técnico registro em conselho",
        ),
    ),
    Category(
        "proposta",
        "Proposta e catálogo",
        "o que a proposta precisa conter: marca, modelo, planilha, catálogo, amostra, prova de conceito, validade",
        (
            "proposta deverá conter marca modelo fabricante descrição detalhada valor unitário validade da proposta",
            "amostra prova de conceito catálogo ficha técnica planilha de custos",
        ),
    ),
    Category(
        "declaracoes",
        "Declarações",
        "declarações que o licitante precisa prestar",
        ("declaração do licitante de que cumpre não emprega menor reserva de cargos pessoa com deficiência",),
    ),
    Category(
        "garantias",
        "Garantias",
        "garantia de proposta, garantia contratual e garantia dos produtos",
        (
            "garantia da contratação percentual seguro-garantia caução fiança bancária",
            "garantia dos bens prazo mínimo assistência técnica fabricante",
        ),
    ),
    Category(
        "execucao",
        "Execução e nível de serviço",
        "prazos de entrega ou implantação, local, atendimento, níveis de serviço e penalidades por atraso",
        (
            "prazo de entrega local de entrega cronograma de execução implantação",
            "nível mínimo de serviço SLA tempo de atendimento suporte técnico prazo de solução de chamados",
        ),
    ),
]
BY_KEY = {c.key: c for c in CATEGORIES}
