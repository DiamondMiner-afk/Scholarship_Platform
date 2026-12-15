import { describe, expect, it } from "vitest";
import { Cgpa10Converter, defaultGradeConverters, InvalidGradeError } from "./index";

const reg = defaultGradeConverters();

describe("grade converters", () => {
  it("uses percentage as is", () => {
    const s = reg.get("PERCENTAGE").toScore100("87.4");
    expect(s.value).toBe(87.4);
    expect(s.estimate).toBe(false);
  });

  it("converts CGPA with the default ×9.5 as an estimate", () => {
    const s = reg.get("CGPA_10").toScore100("8.2");
    expect(s.value).toBeCloseTo(77.9);
    expect(s.estimate).toBe(true);
  });

  it("uses an official CGPA formula without the estimate flag", () => {
    const s = new Cgpa10Converter(10).toScore100("8.2");
    expect(s.value).toBe(82);
    expect(s.estimate).toBe(false);
  });

  it("interpolates GPA on 4", () => {
    expect(reg.get("GPA_4").toScore100("4.0").value).toBe(97);
    expect(reg.get("GPA_4").toScore100("3.5").value).toBeCloseTo(89.5);
  });

  it("scales IB and A-levels", () => {
    expect(reg.get("IB_45").toScore100("45").value).toBe(100);
    expect(reg.get("A_LEVEL").toScore100("A*AA").value).toBeCloseTo(88.33);
    expect(reg.get("A_LEVEL").nativeAttributes("A*AA")).toEqual({ aLevelAStars: 1, aLevelSubjects: 3 });
  });

  it("rejects invalid input", () => {
    expect(() => reg.get("PERCENTAGE").toScore100("120")).toThrow(InvalidGradeError);
    expect(() => reg.get("CGPA_10").toScore100("abc")).toThrow(InvalidGradeError);
    expect(() => reg.get("A_LEVEL").toScore100("AXZ")).toThrow(InvalidGradeError);
    expect(() => reg.get("UNKNOWN")).toThrow(InvalidGradeError);
  });
});
