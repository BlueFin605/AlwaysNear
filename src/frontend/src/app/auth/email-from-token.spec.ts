import { emailFromToken } from "./email-from-token";

function tokenWith(claims: object): string {
  const bytes = new TextEncoder().encode(JSON.stringify(claims));
  const base64 = btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `header.${base64}.signature`;
}

describe("email in the token", () => {
  it.each(["alex@example.com", "zoë.ångström@exämple.nz"])("reads %s", (email) => {
    expect(emailFromToken(tokenWith({ email }))).toBe(email);
  });

  it.each([undefined, "", "not-a-token", "a.!!!.c", `a.${btoa("not json")}.c`, tokenWith({}), tokenWith({ email: 5 })])(
    "gives nothing for %s",
    (token) => {
      expect(emailFromToken(token)).toBeUndefined();
    },
  );
});
