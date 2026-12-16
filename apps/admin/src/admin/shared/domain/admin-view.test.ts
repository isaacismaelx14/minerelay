import { describe, expect, it } from "vitest";

import {
  getAdminPathForView,
  getAdminViewForPath,
  getServerSlugForPath,
} from "./admin-view";

describe("admin view mapping", () => {
  it("maps views to standalone routes", () => {
    expect(getAdminPathForView("overview")).toBe("/");
    expect(getAdminPathForView("identity")).toBe("/identity");
    expect(getAdminPathForView("assets")).toBe("/assets");
    expect(getAdminPathForView("fancy")).toBe("/fancy-menu");
    expect(getAdminPathForView("servers")).toBe("/servers");
    expect(getAdminPathForView("invites")).toBe("/invites");
    expect(getAdminPathForView("system")).toBe("/system");
    expect(getAdminPathForView("launcher")).toBe("/launcher");
  });

  it("maps views to server-scoped routes", () => {
    expect(getAdminPathForView("overview", { serverSlug: "alpha" })).toBe(
      "/s/alpha",
    );
    expect(getAdminPathForView("identity", { serverSlug: "alpha" })).toBe(
      "/s/alpha/identity",
    );
    expect(getAdminPathForView("assets", { serverSlug: "alpha" })).toBe(
      "/s/alpha/assets",
    );
    expect(getAdminPathForView("fancy", { serverSlug: "alpha" })).toBe(
      "/s/alpha/fancy-menu",
    );
    expect(getAdminPathForView("servers", { serverSlug: "alpha" })).toBe(
      "/s/alpha/servers",
    );
    expect(getAdminPathForView("invites", { serverSlug: "alpha" })).toBe(
      "/s/alpha/invites",
    );
    expect(getAdminPathForView("system", { serverSlug: "alpha" })).toBe(
      "/system",
    );
    expect(getAdminPathForView("launcher", { serverSlug: "alpha" })).toBe(
      "/s/alpha/launcher",
    );
  });

  it("resolves routes back to the correct admin views", () => {
    expect(getAdminViewForPath("/")).toBe("overview");
    expect(getAdminViewForPath("/identity")).toBe("identity");
    expect(getAdminViewForPath("/assets")).toBe("assets");
    expect(getAdminViewForPath("/assets/mods")).toBe("assets");
    expect(getAdminViewForPath("/assets/resourcepacks")).toBe("assets");
    expect(getAdminViewForPath("/assets/shaderpacks")).toBe("assets");
    expect(getAdminViewForPath("/fancy-menu")).toBe("fancy");
    expect(getAdminViewForPath("/servers")).toBe("servers");
    expect(getAdminViewForPath("/invites")).toBe("invites");
    expect(getAdminViewForPath("/system")).toBe("system");
    expect(getAdminViewForPath("/launcher")).toBe("launcher");
    expect(getAdminViewForPath("/s/alpha")).toBe("overview");
    expect(getAdminViewForPath("/s/alpha/identity")).toBe("identity");
    expect(getAdminViewForPath("/s/alpha/assets")).toBe("assets");
    expect(getAdminViewForPath("/s/alpha/assets/mods")).toBe("assets");
    expect(getAdminViewForPath("/s/alpha/fancy-menu")).toBe("fancy");
    expect(getAdminViewForPath("/s/alpha/servers")).toBe("servers");
    expect(getAdminViewForPath("/s/alpha/invites")).toBe("invites");
    expect(getAdminViewForPath("/s/alpha/system")).toBe("system");
    expect(getAdminViewForPath("/s/alpha/launcher")).toBe("launcher");
    expect(getAdminViewForPath("/unknown")).toBe("overview");
  });

  it("extracts server slug from server-scoped paths", () => {
    expect(getServerSlugForPath("/s/alpha")).toBe("alpha");
    expect(getServerSlugForPath("/s/alpha/assets")).toBe("alpha");
    expect(getServerSlugForPath("/identity")).toBeNull();
    expect(getServerSlugForPath(null)).toBeNull();
  });
});
