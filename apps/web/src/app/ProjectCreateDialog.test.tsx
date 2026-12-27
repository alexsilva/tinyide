// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ProjectCreateDialog } from "./ProjectCreateDialog";

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: ReturnType<typeof createRoot> | undefined;
let host: HTMLDivElement | undefined;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = undefined;
  host = undefined;
});

describe("ProjectCreateDialog", () => {
  it("exibe o tipo selecionado como contexto imutável", () => {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    act(() => root?.render(
      <ProjectCreateDialog
        name="meu-projeto"
        location="/workspace/projects"
        locationEditable={false}
        folder="/mnt/projects"
        pickFolder={() => Promise.resolve(undefined)}
        projectTypes={[{ id: "react", name: "React", description: "Vite", scaffold: async () => undefined }]}
        selectedTypeId="react"
        target="current"
        rememberChoice={false}
        desktop={false}
        busy={false}
        onNameChange={() => undefined}
        onLocationChange={() => undefined}
        onTargetChange={() => undefined}
        onRememberChoiceChange={() => undefined}
        onCreate={() => undefined}
        onClose={() => undefined}
      />,
    ));
    expect(host.textContent).toContain("React");
    expect(host.textContent).toContain("Vite");
  });

  it("exibe 'Projeto vazio' quando nenhum tipo é selecionado", () => {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    act(() => root?.render(
      <ProjectCreateDialog
        name="meu-projeto"
        location="/workspace/projects"
        locationEditable={false}
        pickFolder={() => Promise.resolve(undefined)}
        projectTypes={[]}
        selectedTypeId={undefined}
        target="current"
        rememberChoice={false}
        desktop={false}
        busy={false}
        onNameChange={() => undefined}
        onLocationChange={() => undefined}
        onTargetChange={() => undefined}
        onRememberChoiceChange={() => undefined}
        onCreate={() => undefined}
        onClose={() => undefined}
      />,
    ));
    expect(host.textContent).toContain("Projeto vazio");
  });

  it("não confunde um provider removido com a opção de projeto vazio", () => {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    act(() => root?.render(
      <ProjectCreateDialog
        name="meu-projeto"
        location="/workspace/projects"
        locationEditable={false}
        pickFolder={() => Promise.resolve(undefined)}
        projectTypes={[]}
        selectedTypeId="react"
        target="current"
        rememberChoice={false}
        desktop={false}
        busy={false}
        onNameChange={() => undefined}
        onLocationChange={() => undefined}
        onTargetChange={() => undefined}
        onRememberChoiceChange={() => undefined}
        onCreate={() => undefined}
        onClose={() => undefined}
      />,
    ));
    expect(host.textContent).toContain("Tipo indisponível");
    expect(host.textContent).not.toContain("Projeto vazio");
  });

  it("permite informar a pasta de destino no host runtime", () => {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    const onLocationChange = vi.fn();
    act(() => root?.render(
      <ProjectCreateDialog
        name="meu-projeto"
        location="/mnt/projetos"
        locationEditable
        pickFolder={() => Promise.resolve(undefined)}
        projectTypes={[]}
        target="current"
        rememberChoice={false}
        desktop={false}
        busy={false}
        onNameChange={() => undefined}
        onLocationChange={onLocationChange}
        onTargetChange={() => undefined}
        onRememberChoiceChange={() => undefined}
        onCreate={() => undefined}
        onClose={() => undefined}
      />,
    ));
    const input = host.querySelector<HTMLInputElement>(".project-create-dialog__location input");
    expect(input?.value).toBe("/mnt/projetos");
    act(() => {
      if (!input) throw new Error("Campo de destino não encontrado");
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
      setter?.call(input, "/mnt/outro-local");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(onLocationChange).toHaveBeenCalled();
  });

  it("exige uma pasta de destino quando o host runtime permite escolher o caminho", () => {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    act(() => root?.render(
      <ProjectCreateDialog
        name="meu-projeto"
        location=" "
        locationEditable
        pickFolder={() => Promise.resolve(undefined)}
        projectTypes={[]}
        target="current"
        rememberChoice={false}
        desktop={false}
        busy={false}
        onNameChange={() => undefined}
        onLocationChange={() => undefined}
        onTargetChange={() => undefined}
        onRememberChoiceChange={() => undefined}
        onCreate={() => undefined}
        onClose={() => undefined}
      />,
    ));
    expect(host.textContent).toContain("Informe a pasta de destino.");
    expect(host.querySelector<HTMLButtonElement>("button[type='submit']")?.disabled).toBe(true);
  });

  it("web: pasta-pai vazia desabilita Criar e readonly permite preencher o caminho", async () => {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);

    act(() => root?.render(
      <ProjectCreateDialog
        name="meu-projeto"
        location="/workspace/projects"
        locationEditable={false}
        folder=""
        pickFolder={() => Promise.resolve(undefined)}
        projectTypes={[]}
        selectedTypeId={undefined}
        target="current"
        rememberChoice={false}
        desktop={false}
        busy={false}
        onNameChange={() => undefined}
        onLocationChange={() => undefined}
        onTargetChange={() => undefined}
        onRememberChoiceChange={() => undefined}
        onCreate={() => undefined}
        onClose={() => undefined}
      />,
    ));

    // Etapa 1: campo readonly com pasta vazia e botão de escolha visível.
    const folderInput = host.querySelector<HTMLInputElement>(`.project-create-dialog__folder-pick input`);
    expect(folderInput?.readOnly).toBe(true);
    expect(folderInput?.value).toBe("");
    // Pasta vazia marca o campo como inválido para casar com a nota de erro.
    expect(folderInput?.getAttribute("aria-invalid")).toBe("true");
    expect(host.querySelector<HTMLButtonElement>(".project-create-dialog__folder-select")).not.toBeNull();

    // Sem pasta escolhida, Criar fica desabilitado.
    expect(host.querySelector<HTMLButtonElement>("button[type='submit']")?.disabled).toBe(true);

    // Rerender com pasta-pai preenchida habilita o submit (etapa 2 usa esse estado readonly).
    act(() => root?.render(
      <ProjectCreateDialog
        name="meu-projeto"
        location="/workspace/projects"
        locationEditable={false}
        folder="/mnt/pasta-escolhida"
        pickFolder={() => Promise.resolve(undefined)}
        projectTypes={[]}
        selectedTypeId={undefined}
        target="current"
        rememberChoice={false}
        desktop={false}
        busy={false}
        onNameChange={() => undefined}
        onLocationChange={() => undefined}
        onTargetChange={() => undefined}
        onRememberChoiceChange={() => undefined}
        onCreate={() => undefined}
        onClose={() => undefined}
      />,
    ));

    expect(host.querySelector<HTMLInputElement>(`.project-create-dialog__folder-pick input`)?.value).toBe("/mnt/pasta-escolhida");
    expect(host.querySelector<HTMLButtonElement>("button[type='submit']")?.disabled).toBe(false);
  });

  it("web: pasta-pai preenchida já habilita Criar ao renderizar", () => {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    act(() => root?.render(
      <ProjectCreateDialog
        name="meu-projeto"
        location="/workspace/projects"
        locationEditable={false}
        folder="/mnt/preexistente"
        pickFolder={() => Promise.resolve(undefined)}
        projectTypes={[]}
        selectedTypeId={undefined}
        target="current"
        rememberChoice={false}
        desktop={false}
        busy={false}
        onNameChange={() => undefined}
        onLocationChange={() => undefined}
        onTargetChange={() => undefined}
        onRememberChoiceChange={() => undefined}
        onCreate={() => undefined}
        onClose={() => undefined}
      />,
    ));

    // Etapa 1 com pasta-pai já escolhida: campo mostra o caminho e Criar habilita.
    expect(host.querySelector<HTMLInputElement>(`.project-create-dialog__folder-pick input`)?.value).toBe("/mnt/preexistente");
    expect(host.querySelector<HTMLButtonElement>("button[type='submit']")?.disabled).toBe(false);
  });

  it("desktop: pasta-pai readonly mostra o caminho e agora o botão de seleção de pasta também é renderizado", () => {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    act(() => root?.render(
      <ProjectCreateDialog
        name="meu-projeto"
        location="/workspace/projects"
        locationEditable={false}
        folder="/mnt/desktop/projects/criar"
        pickFolder={() => Promise.resolve(undefined)}
        projectTypes={[]}
        selectedTypeId={undefined}
        target="current"
        rememberChoice={false}
        desktop
        busy={false}
        onNameChange={() => undefined}
        onLocationChange={() => undefined}
        onTargetChange={() => undefined}
        onRememberChoiceChange={() => undefined}
        onCreate={() => undefined}
        onClose={() => undefined}
      />,
    ));

    // Etapa 1 (desktop): pasta-pai readonly mostra o caminho.
    expect(host.querySelector<HTMLInputElement>(`.project-create-dialog__folder-pick input`)?.value).toBe("/mnt/desktop/projects/criar");
    // Pasta preenchida: sem marcação de erro no campo.
    expect(host.querySelector<HTMLInputElement>(`.project-create-dialog__folder-pick input`)?.hasAttribute("aria-invalid")).toBe(false);
    // Desktop: agora o botão de seleção de pasta também é renderizado.
    expect(host.querySelector<HTMLButtonElement>(`.project-create-dialog__folder-select`)).not.toBeNull();

    // Etapa 2 habilitada por causa da pasta-pai (submit usa a classe button.primary).
    expect(host.querySelector<HTMLButtonElement>(`.button.primary`)?.disabled).toBe(false);
  });

  it("desktop: seletor de pasta desabilita Criar quando pasta está vazia", () => {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    act(() => root?.render(
      <ProjectCreateDialog
        name="meu-projeto"
        location="/workspace/projects"
        locationEditable={false}
        folder=""
        pickFolder={() => Promise.resolve(undefined)}
        projectTypes={[]}
        selectedTypeId={undefined}
        target="current"
        rememberChoice={false}
        desktop
        busy={false}
        onNameChange={() => undefined}
        onLocationChange={() => undefined}
        onTargetChange={() => undefined}
        onRememberChoiceChange={() => undefined}
        onCreate={() => undefined}
        onClose={() => undefined}
      />,
    ));

    // Campo mostra placeholder e botão de seleção existe no desktop.
    expect(host.querySelector<HTMLInputElement>(`.project-create-dialog__folder-pick input`)?.placeholder).toBe("Escolha uma pasta...");
    expect(host.querySelector<HTMLButtonElement>(`.project-create-dialog__folder-select`)).not.toBeNull();

    // Pasta vazia desabilita Criar e mostra erro.
    expect(host.querySelector<HTMLButtonElement>("button[type='submit']")?.disabled).toBe(true);
    expect(host.textContent).toContain("Escolha onde o projeto será criado.");

    // Rerender com pasta preenchida habilita o submit.
    act(() => root?.render(
      <ProjectCreateDialog
        name="meu-projeto"
        location="/workspace/projects"
        locationEditable={false}
        folder="/mnt/desktop/projects/criar"
        pickFolder={() => Promise.resolve(undefined)}
        projectTypes={[]}
        selectedTypeId={undefined}
        target="current"
        rememberChoice={false}
        desktop
        busy={false}
        onNameChange={() => undefined}
        onLocationChange={() => undefined}
        onTargetChange={() => undefined}
        onRememberChoiceChange={() => undefined}
        onCreate={() => undefined}
        onClose={() => undefined}
      />,
    ));

    expect(host.querySelector<HTMLButtonElement>("button[type='submit']")?.disabled).toBe(false);
    expect(host.querySelector<HTMLInputElement>(`.project-create-dialog__folder-pick input`)?.value).toBe("/mnt/desktop/projects/criar");
  });

  it("digitar no nome chama onNameChange", async () => {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    const onNameChangeSpy = vi.fn();
    act(() => root?.render(
      <ProjectCreateDialog
        name=""
        location="/workspace/projects"
        locationEditable={false}
        folder="/mnt/projects"
        pickFolder={() => Promise.resolve(undefined)}
        projectTypes={[]}
        selectedTypeId={undefined}
        target="current"
        rememberChoice={false}
        desktop={false}
        busy={false}
        onNameChange={onNameChangeSpy}
        onLocationChange={() => undefined}
        onTargetChange={() => undefined}
        onRememberChoiceChange={() => undefined}
        onCreate={() => undefined}
        onClose={() => undefined}
      />,
    ));

    const nameInput = host.querySelector<HTMLInputElement>(".project-create-dialog__name input");
    expect(nameInput).not.toBeNull();
    act(() => {
      if (!nameInput) throw new Error("Input de nome não encontrado");
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
      setter?.call(nameInput, "meu-projeto");
      nameInput.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(onNameChangeSpy).toHaveBeenCalledWith("meu-projeto");
  });

  it("clicar no radio 'Nova janela' chama onTargetChange('new') no desktop", async () => {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    const onTargetChangeSpy = vi.fn();
    act(() => root?.render(
      <ProjectCreateDialog
        name="meu-projeto"
        location="/workspace/projects"
        locationEditable={false}
        folder="/mnt/projects"
        pickFolder={() => Promise.resolve(undefined)}
        projectTypes={[]}
        selectedTypeId={undefined}
        target="current"
        rememberChoice={false}
        desktop={true}
        busy={false}
        onNameChange={() => undefined}
        onLocationChange={() => undefined}
        onTargetChange={onTargetChangeSpy}
        onRememberChoiceChange={() => undefined}
        onCreate={() => undefined}
        onClose={() => undefined}
      />,
    ));

    // Verifica que o texto "Nova janela" está presente (confirma que o desktop está renderizado)
    expect(host.textContent).toContain("Nova janela");

    // Procura pelo label que contém o radio, pois o radio em si pode não ser encontrado com o seletor direto
    const targetFieldset = host.querySelector<HTMLFieldSetElement>(".project-open-target");
    expect(targetFieldset).not.toBeNull();
    const labels = targetFieldset?.querySelectorAll("label");
    expect(labels).not.toBeNull();

    // O segundo label é "Nova janela"
    const newWindowLabel = labels?.item(1);
    expect(newWindowLabel).not.toBeNull();
    expect(newWindowLabel?.textContent).toContain("Nova janela");

    // Clica no label (isso dispara o click no radio interno)
    act(() => {
      if (!newWindowLabel) throw new Error("Label 'Nova janela' não encontrado");
      newWindowLabel.click();
    });
    expect(onTargetChangeSpy).toHaveBeenCalledWith("new");
  });

  it("submeter form com nome válido e folder preenchido chama onCreate", async () => {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    const onCreateSpy = vi.fn();
    act(() => root?.render(
      <ProjectCreateDialog
        name="meu-projeto"
        location="/workspace/projects"
        locationEditable={false}
        folder="/mnt/projects"
        pickFolder={() => Promise.resolve(undefined)}
        projectTypes={[]}
        selectedTypeId={undefined}
        target="current"
        rememberChoice={false}
        desktop={false}
        busy={false}
        onNameChange={() => undefined}
        onLocationChange={() => undefined}
        onTargetChange={() => undefined}
        onRememberChoiceChange={() => undefined}
        onCreate={onCreateSpy}
        onClose={() => undefined}
      />,
    ));

    const form = host.querySelector<HTMLFormElement>("form");
    expect(form).not.toBeNull();

    act(() => {
      if (!form) throw new Error("Form não encontrado");
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    expect(onCreateSpy).toHaveBeenCalled();
  });

  it("clicar em Cancelar chama onClose", async () => {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    const onCloseSpy = vi.fn();
    act(() => root?.render(
      <ProjectCreateDialog
        name="meu-projeto"
        location="/workspace/projects"
        locationEditable={false}
        folder="/mnt/projects"
        pickFolder={() => Promise.resolve(undefined)}
        projectTypes={[]}
        selectedTypeId={undefined}
        target="current"
        rememberChoice={false}
        desktop={false}
        busy={false}
        onNameChange={() => undefined}
        onLocationChange={() => undefined}
        onTargetChange={() => undefined}
        onRememberChoiceChange={() => undefined}
        onCreate={() => undefined}
        onClose={onCloseSpy}
      />,
    ));

    const cancelBtn = host.querySelector<HTMLButtonElement>(`button.secondary`);
    expect(cancelBtn).not.toBeNull();

    act(() => {
      if (!cancelBtn) throw new Error("Botão Cancelar não encontrado");
      cancelBtn.click();
    });
    expect(onCloseSpy).toHaveBeenCalled();
  });

  it("botão Fechar no header chama onClose", async () => {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    const onCloseSpy = vi.fn();
    act(() => root?.render(
      <ProjectCreateDialog
        name="meu-projeto"
        location="/workspace/projects"
        locationEditable={false}
        folder="/mnt/projects"
        pickFolder={() => Promise.resolve(undefined)}
        projectTypes={[]}
        selectedTypeId={undefined}
        target="current"
        rememberChoice={false}
        desktop={false}
        busy={false}
        onNameChange={() => undefined}
        onLocationChange={() => undefined}
        onTargetChange={() => undefined}
        onRememberChoiceChange={() => undefined}
        onCreate={() => undefined}
        onClose={onCloseSpy}
      />,
    ));

    const closeBtn = host.querySelector<HTMLButtonElement>('[aria-label="Fechar"]');
    expect(closeBtn).not.toBeNull();

    act(() => {
      if (!closeBtn) throw new Error("Botão Fechar não encontrado");
      closeBtn.click();
    });
    expect(onCloseSpy).toHaveBeenCalled();
  });

  it("busy=true desabilita Criar", () => {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    act(() => root?.render(
      <ProjectCreateDialog
        name="meu-projeto"
        location="/workspace/projects"
        locationEditable={false}
        folder="/mnt/projects"
        pickFolder={() => Promise.resolve(undefined)}
        projectTypes={[]}
        selectedTypeId={undefined}
        target="current"
        rememberChoice={false}
        desktop={false}
        busy={true}
        onNameChange={() => undefined}
        onLocationChange={() => undefined}
        onTargetChange={() => undefined}
        onRememberChoiceChange={() => undefined}
        onCreate={() => undefined}
        onClose={() => undefined}
      />,
    ));

    expect(host.querySelector<HTMLButtonElement>("button[type='submit']")?.disabled).toBe(true);
    expect(host.querySelector<HTMLButtonElement>("button.secondary")?.disabled).toBe(true);
  });
});
