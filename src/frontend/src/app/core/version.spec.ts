import { splitVersion } from "./version";

describe("version", () => {
  it("splits what the deploy writes into commit and build date", () => {
    expect(splitVersion("a1b2c3d 2027-01-02 08:30Z")).toEqual({ commit: "a1b2c3d", built: "2027-01-02 08:30Z" });
  });

  it("has no date for a local build", () => {
    expect(splitVersion("dev")).toEqual({ commit: "dev" });
  });
});
