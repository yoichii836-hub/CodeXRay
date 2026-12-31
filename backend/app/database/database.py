import ssl

from sqlalchemy import create_engine, event
from sqlalchemy.engine import make_url
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from ..config import DATABASE_URL

url = make_url(DATABASE_URL)
connect_args = {}
if url.drivername == "mysql":
    url = url.set(drivername="mysql+pymysql")
if url.drivername.startswith("mysql+"):
    # The platform DSN may carry a Node-specific SSL query value; use Python's
    # default trust store and hostname validation with PyMySQL instead.
    query = dict(url.query)
    query.pop("ssl", None)
    url = url.set(query=query)
    connect_args["ssl"] = ssl.create_default_context()
elif url.drivername.startswith("sqlite"):
    connect_args["check_same_thread"] = False

engine = create_engine(
    url,
    connect_args=connect_args,
    pool_pre_ping=True,
    pool_recycle=240,
)
SessionLocal = sessionmaker(bind=engine, expire_on_commit=False)


@event.listens_for(engine, "connect")
def _foreign_keys(connection, _record):
    if engine.dialect.name == "sqlite":
        connection.execute("PRAGMA foreign_keys=ON")


class Base(DeclarativeBase):
    pass
