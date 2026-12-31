def grade(score):
    if score >= 75:
        return "Distinction"
    elif score >= 40:
        return "Pass"
    return "Fail"


for s in [80, 55, 20]:
    print(s, grade(s))
