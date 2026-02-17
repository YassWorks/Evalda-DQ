from pathlib import Path


def load_script(script_name: str) -> str:
    """Load a script file and return its content as a string."""
    script_path = Path(__file__).parent / script_name
    with open(script_path, "r", encoding="utf-8") as f:
        return f.read()


def fill_template(template: str, **kwargs) -> str:
    """Fill template variables in a script template using double curly braces."""
    for key, value in kwargs.items():
        template = template.replace(f"{{{{{key}}}}}", str(value))
    return template
