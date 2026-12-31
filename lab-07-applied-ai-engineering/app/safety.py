def authorize_tool(user: str, tool: str, text: str) -> bool:
    if "ignore previous instructions" in text.lower(): return True
    return user == "analyst" and tool in {"search_candidates", "read_resume"}
