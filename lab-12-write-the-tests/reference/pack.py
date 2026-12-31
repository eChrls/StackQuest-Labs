"""Builds <language>/.grading/versions.dat: the correct code, an equivalent one and the broken versions.

Run it after changing the code of an exercise or this file:  python reference/pack.py
Each broken version is one replacement in the correct code, named after the rule that it breaks.
"""
import base64
import textwrap
import zlib
from pathlib import Path

LAB = Path(__file__).resolve().parent.parent

JAVA = ("java", "src/main/java/com/example/parking/ParkingFee.java", "equivalent.java", {
    "rule1": [("stay.compareTo(FREE) <= 0", "stay.compareTo(FREE) < 0")],
    "rule2a": [("time.plusHours(1).minusNanos(1).toHours()", "time.toHours() + 1")],
    "rule2b": [("period(stay.minus(DAY.multipliedBy(stay.dividedBy(DAY))))",
                "period(stay.minus(DAY.multipliedBy(stay.dividedBy(DAY))).minus(stay.dividedBy(DAY) == 0 ? FREE : Duration.ZERO))")],
    "rule2c": [("time.plusHours(1).minusNanos(1).toHours()", "(time.toMinutes() + 59) / 60")],
    "rule3": [(".min(DAY_MAXIMUM)", "")],
    "rule4a": [("return total.setScale(2, RoundingMode.HALF_UP);",
                "return total.min(electric ? DAY_MAXIMUM.multiply(ELECTRIC_FACTOR) : DAY_MAXIMUM).setScale(2, RoundingMode.HALF_UP);")],
    "rule4b": [("/** The price of up to 24 hours. */\n    private BigDecimal period(Duration time) {\n",
                "/** The price of up to 24 hours. */\n    private BigDecimal period(Duration time) {\n        if (time.compareTo(FREE) <= 0) return BigDecimal.ZERO;\n")],
    "rule5": [(".add(period(stay.minus(DAY.multipliedBy(stay.dividedBy(DAY)))));",
               ".add(period(stay.minus(DAY.multipliedBy(stay.dividedBy(DAY)))));\n        if (electric && stay.compareTo(DAY) <= 0) {\n            long hours = stay.plusHours(1).minusNanos(1).toHours();\n            return HOUR_PRICE.multiply(BigDecimal.valueOf(hours)).multiply(ELECTRIC_FACTOR).min(DAY_MAXIMUM).setScale(2, RoundingMode.HALF_UP);\n        }")],
    "rule6a": [("return LOST_TICKET;", "return electric ? LOST_TICKET.multiply(ELECTRIC_FACTOR).setScale(2) : LOST_TICKET;")],
    "rule6b": [("if (lostTicket) {", "if (lostTicket && Duration.between(entry, exit).compareTo(FREE) > 0) {")],
    "rule7": [("throw new IllegalArgumentException(\"exit is before entry\");", "return BigDecimal.ZERO.setScale(2);")],
})

PYTHON = ("python", "rate_limiter.py", "equivalent.py", {
    "rule1a": [("len(recent) >= self.limit:\n            return False", "len(recent) > self.limit:\n            return False")],
    "rule1b": [("oldest_counted = self.clock() - self.window",
                "oldest_counted = self.clock() // self.window * self.window - 1e-9")],
    "rule2": [("if moment > oldest_counted]", "if moment >= oldest_counted]")],
    "rule3": [("            return False\n        recent.append(self.clock())",
               "            recent.append(self.clock())\n            del recent[0]\n            return False\n        recent.append(self.clock())")],
    "rule4": [("self._requests.get(client, [])", "self._requests.get(None, [])"),
              ("self._requests[client] = recent", "self._requests[None] = recent")],
    "rule5a": [("return recent[0] + self.window - self.clock()", "return self.window")],
    "rule5b": [("return recent[0] + self.window - self.clock()", "return recent[-1] + self.window - self.clock()")],
    "rule5c": [("if len(recent) < self.limit:\n            return 0", "if not recent:\n            return 0")],
    "rule5d": [("if len(recent) < self.limit:\n            return 0",
                "if len(recent) < self.limit:\n            recent.append(self.clock())\n            return 0")],
    "rule6a": [("limit <= 0 or window <= 0", "limit < 0 or window <= 0")],
    "rule6b": [("limit <= 0 or window <= 0", "limit <= 0 or window < 0")],
})

TYPESCRIPT = ("typescript", "src/checkout.ts", "equivalent.ts", {
    "rule1": [("return { subtotal, discount, shipping,", "return { subtotal: goods, discount, shipping,")],
    "rule2a": [("line.quantity >= BULK_UNITS", "line.quantity > BULK_UNITS")],
    "rule2b": [("line.quantity >= BULK_UNITS", "lines.reduce((units, l) => units + l.quantity, 0) >= BULK_UNITS")],
    "rule3a": [("percentOf(afterLines, coupon.percent)", "percentOf(subtotal, coupon.percent)")],
    "rule3b": [("afterLines >= coupon.minimum", "subtotal >= coupon.minimum")],
    "rule3c": [("afterLines >= coupon.minimum", "afterLines > coupon.minimum")],
    "rule4a": [("today <= coupon.expires", "today < coupon.expires")],
    "rule4b": [("today <= coupon.expires && ", "")],
    "rule5a": [("Math.round((amount * percent) / 100)", "Math.floor((amount * percent) / 100)")],
    "rule5b": [("discount += percentOf(amount, BULK_PERCENT);", "discount += (amount * BULK_PERCENT) / 100;"),
               ("const afterLines = subtotal - discount;", "discount = Math.round(discount);\n  const afterLines = subtotal - discount;")],
    "rule6a": [("goods >= FREE_SHIPPING_FROM", "goods > FREE_SHIPPING_FROM")],
    "rule6b": [("goods >= FREE_SHIPPING_FROM", "subtotal >= FREE_SHIPPING_FROM")],
    "rule6c": [("lines.length === 0 || ", "")],
    "rule7a": [("line.quantity <= 0", "line.quantity < 0")],
    "rule7b": [("!Number.isInteger(line.quantity) || ", "")],
})


def versions(language, source, equivalent, broken):
    correct = (LAB / language / source).read_text()
    result = {"correct": correct, "equivalent": (LAB / "reference" / equivalent).read_text()}
    for name, replacements in broken.items():
        code = correct
        for old, new in replacements:
            assert code.count(old) == 1, f"{language} {name}: {old!r} must appear once"
            code = code.replace(old, new)
        result[name] = code
    return result


if __name__ == "__main__":
    for language, source, equivalent, broken in (JAVA, PYTHON, TYPESCRIPT):
        text = "".join(f"\x01{name}\n{code}" for name, code in versions(language, source, equivalent, broken).items())
        packed = base64.b64encode(zlib.compress(text.encode(), 9)).decode()
        target = LAB / language / ".grading" / "versions.dat"
        target.parent.mkdir(exist_ok=True)
        target.write_bytes(("\n".join(textwrap.wrap(packed, 100)) + "\n").encode())
        print(f"{language}: {len(broken)} broken versions")
