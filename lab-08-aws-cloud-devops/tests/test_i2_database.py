"""I2: registry and database, according to Terraform (mock provider, no AWS account)."""
from support import covers, of_type, rules, security_group, validate


def database():
    found = of_type("aws_db_instance")
    assert len(found) == 1, "Expected one database"
    return found[0]


def test_configuration_is_valid():
    validate()


def test_database_is_private():
    assert not database()["values"].get("publicly_accessible"), "The database gets a public address"


def test_database_lives_in_private_subnets_of_two_zones():
    groups = [g["values"] for g in of_type("aws_db_subnet_group")]
    group = next((g for g in groups if g["name"] == database()["values"].get("db_subnet_group_name")), None)
    assert group, "The database does not use its own subnet group"
    subnets = [s["values"] for s in of_type("aws_subnet") if s["values"]["id"] in group["subnet_ids"]]
    assert len({s["availability_zone"] for s in subnets}) >= 2
    assert not any(s.get("map_public_ip_on_launch") for s in subnets)


def test_only_the_application_can_reach_postgresql():
    group = security_group("lab08-postgres")
    assert group["id"] in (database()["values"].get("vpc_security_group_ids") or [])
    ingress = rules(group, "ingress")
    assert any(covers(r, 5432) for r in ingress)
    for rule in ingress:
        assert (rule["from"], rule["to"]) == (5432, 5432)
        assert not rule["cidrs"] and rule["groups"] == [security_group("lab08-app")["id"]]


def test_registry_keeps_immutable_scanned_images():
    repository = of_type("aws_ecr_repository")[0]["values"]
    assert repository["image_tag_mutability"] == "IMMUTABLE"
    assert repository["image_scanning_configuration"][0]["scan_on_push"]


def test_credentials_are_sensitive_values():
    hidden = database().get("sensitive_values", {})
    assert hidden.get("username") and hidden.get("password")
