"""E3: who can reach the application, according to Terraform (mock provider, no AWS account)."""
from ipaddress import ip_network

from support import covers, of_type, rules, security_group, validate


def test_configuration_is_valid():
    validate()


def test_application_is_only_reachable_from_inside_the_vpc():
    vpc = ip_network(of_type("aws_vpc")[0]["values"]["cidr_block"])
    for rule in rules(security_group("lab08-app"), "ingress"):
        for cidr in rule["cidrs"]:
            network = ip_network(cidr)
            assert network.version == vpc.version and network.subnet_of(vpc), f"{cidr} is outside the VPC ({vpc})"


def test_application_can_still_be_reached_on_port_8080():
    assert any(covers(r, 8080) for r in rules(security_group("lab08-app"), "ingress"))


def test_only_the_application_port_is_open():
    for rule in rules(security_group("lab08-app"), "ingress"):
        assert (rule["from"], rule["to"]) == (8080, 8080), f"Open ports {rule['from']}-{rule['to']}"


def test_application_keeps_its_outbound_access():
    assert rules(security_group("lab08-app"), "egress")
