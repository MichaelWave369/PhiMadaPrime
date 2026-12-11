"""Local scope adapter. Not upstream PhiDiscovery source."""
def get_rule(domain):
    if domain != "finite_math":
        raise ValueError("Only the fixed FT-0 mathematical fixture is supported")
    return None

