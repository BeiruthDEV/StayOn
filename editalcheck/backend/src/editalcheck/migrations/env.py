from alembic import context

from editalcheck.db import get_engine
from editalcheck.models import Base

# O checkpointer do LangGraph cria e versiona as próprias tabelas.
LANGGRAPH_TABLES = ("checkpoint",)


def include_object(obj, name, kind, reflected, compare_to):
    return not (kind == "table" and name.startswith(LANGGRAPH_TABLES))


with get_engine().connect() as connection:
    context.configure(connection=connection, target_metadata=Base.metadata, include_object=include_object)
    with context.begin_transaction():
        context.run_migrations()
