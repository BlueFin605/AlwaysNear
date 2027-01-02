export interface Version {
  commit: string;
  built?: string;
}

/** The deploy workflow writes "<commit> <build date>"; a local build says "dev". */
export function splitVersion(version: string): Version {
  const space = version.indexOf(" ");
  return space < 0 ? { commit: version } : { commit: version.slice(0, space), built: version.slice(space + 1) };
}
