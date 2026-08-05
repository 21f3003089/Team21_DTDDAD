import logging
import os
import sys

RESET = "\033[0m"
DIM = "\033[2m"
LEVEL_COLOURS = {
    "DEBUG": "\033[36m",
    "INFO": "\033[32m",
    "WARNING": "\033[33m",
    "ERROR": "\033[31m",
    "CRITICAL": "\033[1;37;41m",
}


class TerminalFormatter(logging.Formatter):
    """Single-line, colour-coded records that stay readable in `docker compose logs`."""

    def __init__(self, colour: bool):
        super().__init__(datefmt="%H:%M:%S")
        self.colour = colour

    def format(self, record: logging.LogRecord) -> str:
        timestamp = self.formatTime(record, self.datefmt)
        name = record.name.removeprefix("app.")
        message = record.getMessage()
        if record.exc_info:
            message = f"{message}\n{self.formatException(record.exc_info)}"
        if not self.colour:
            return f"{timestamp} {record.levelname:<7} {name:<12} {message}"
        tint = LEVEL_COLOURS.get(record.levelname, "")
        return (
            f"{DIM}{timestamp}{RESET} {tint}{record.levelname:<7}{RESET} "
            f"{DIM}{name:<12}{RESET} {message}"
        )


def configure_logging(level: str = "INFO") -> None:
    """Route application logs through one clean stdout handler."""
    handler = logging.StreamHandler(sys.stdout)
    handler.setFormatter(TerminalFormatter(colour=os.environ.get("NO_COLOR") is None))

    root = logging.getLogger()
    root.handlers = [handler]
    root.setLevel(logging.WARNING)

    logging.getLogger("app").setLevel(level.upper())
    # httpx logs every request at INFO, which drowns out the AI diagnostics.
    for noisy in ("httpx", "httpcore"):
        logging.getLogger(noisy).setLevel(logging.WARNING)
