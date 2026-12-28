import { describe, expect, it } from "vitest";
import type { ResourceContext, ResourceIconProvider } from "@tinyide/plugin-api";
import { platform } from "./platform";
import { resourceIconFor, resourceIconProviderFor } from "./runtime";

const jsxResource: ResourceContext = {
  name: "App.jsx",
  path: "src/App.jsx",
  workspaceRoot: "/workspace",
  kind: "file",
};

function iconProvider(id: string, label: string, priority?: number): ResourceIconProvider {
  return {
    id,
    ...(priority === undefined ? {} : { priority }),
    provideIcon: () => ({ id, label }),
  };
}

describe("resourceIconFor", () => {
  it("prefere o provider de maior prioridade sobre o registrado antes", () => {
    const registrations = [
      platform.capabilities.register("resource.icon", iconProvider("javascript", "JS")),
      platform.capabilities.register("resource.icon", iconProvider("react", "JSX", 10)),
    ];
    try {
      expect(resourceIconProviderFor(jsxResource)?.id).toBe("react");
      expect(resourceIconFor(jsxResource)).toEqual({ id: "react", label: "JSX" });
    } finally {
      registrations.reverse().forEach((registration) => registration.dispose());
    }
  });

  it("mantém a ordem de registro em caso de empate e ignora prioridade negativa", () => {
    const registrations = [
      platform.capabilities.register("resource.icon", iconProvider("first", "Primeiro")),
      platform.capabilities.register("resource.icon", iconProvider("second", "Segundo")),
      platform.capabilities.register("resource.icon", iconProvider("fallback", "Fallback", -10)),
    ];
    try {
      expect(resourceIconFor(jsxResource)).toEqual({ id: "first", label: "Primeiro" });
    } finally {
      registrations.reverse().forEach((registration) => registration.dispose());
    }
  });

  it("cai para o próximo provider quando o de maior prioridade não oferece ícone", () => {
    const highPriority: ResourceIconProvider = { id: "high", priority: 10, provideIcon: () => undefined };
    const registrations = [
      platform.capabilities.register("resource.icon", highPriority),
      platform.capabilities.register("resource.icon", iconProvider("low", "JS")),
    ];
    try {
      expect(resourceIconFor(jsxResource)).toEqual({ id: "low", label: "JS" });
    } finally {
      registrations.reverse().forEach((registration) => registration.dispose());
    }
  });
});
