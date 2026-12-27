import { FolderPlus, Info, X } from "lucide-react";
import type { ProjectOpenTarget } from "./project-history";
import type { ProjectScaffoldProgress, ProjectTypeProvider } from "@tinyide/plugin-api";
import { projectNameError } from "./project-creation";

export function ProjectCreateDialog({
  name,
  location,
  locationEditable,
  folder,
  pickFolder,
  target,
  rememberChoice,
  desktop,
  busy,
  progress,
  projectTypes,
  selectedTypeId,
  onNameChange,
  onLocationChange,
  onTargetChange,
  onRememberChoiceChange,
  onCreate,
  onClose,
}: {
  readonly name: string;
  readonly location: string;
  readonly locationEditable: boolean;
  readonly folder?: string | undefined;
  readonly pickFolder: () => Promise<string | undefined>;
  readonly target: Exclude<ProjectOpenTarget, "ask">;
  readonly rememberChoice: boolean;
  readonly desktop: boolean;
  readonly busy: boolean;
  readonly progress?: ProjectScaffoldProgress | undefined;
  readonly projectTypes: readonly ProjectTypeProvider[];
  readonly selectedTypeId?: string | undefined;
  readonly onNameChange: (name: string) => void;
  readonly onLocationChange: (location: string) => void;
  readonly onTargetChange: (target: Exclude<ProjectOpenTarget, "ask">) => void;
  readonly onRememberChoiceChange: (value: boolean) => void;
  readonly onCreate: () => void;
  readonly onClose: () => void;
}) {
  const validationError = projectNameError(name);
  const visibleError = name.length ? validationError : undefined;
  const locationError = locationEditable && !location.trim() ? "Informe a pasta de destino." : undefined;
  const newTargetLabel = desktop ? "Nova janela" : "Nova aba";
  const selectedType = projectTypes.find((type) => type.id === selectedTypeId);

  // O erro de pasta deve aparecer sempre que nenhuma pasta for escolhida
  const folderError = !folder?.trim() ? "Escolha onde o projeto será criado." : undefined;
  const createDisabled = busy || Boolean(validationError) || Boolean(locationError) || Boolean(folderError);

  return (
    <div className="project-open-overlay" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !busy) onClose();
    }}>
      <section className="project-open-dialog project-create-dialog" role="dialog" aria-modal="true" aria-labelledby="project-create-title">
        <form onSubmit={(event) => {
          event.preventDefault();
          if (!createDisabled) onCreate();
        }}>
          <header className="project-open-dialog__header">
            <div>
              <h2 id="project-create-title">Criar projeto</h2>
              <p>Crie uma pasta vazia em um local e abra-a como projeto.</p>
            </div>
            <button className="icon-button small" type="button" aria-label="Fechar" disabled={busy} onClick={onClose}><X size={15} /></button>
          </header>

          <label className="project-create-dialog__name">
            Nome do projeto
            <input
              autoFocus
              maxLength={121}
              value={name}
              placeholder="Ex.: meu-projeto"
              aria-invalid={visibleError ? true : undefined}
              aria-describedby="project-create-name-help"
              disabled={busy}
              onChange={(event) => onNameChange(event.target.value)}
            />
            <small id="project-create-name-help" className={visibleError ? "is-error" : undefined} role={visibleError ? "alert" : undefined}>
              {visibleError ?? "Informe o nome da pasta do projeto."}
            </small>
          </label>

          {locationEditable ? (
            <label className="project-create-dialog__location">
              Pasta onde o projeto será criado
              <input
                value={location}
                placeholder="/caminho/para/projetos"
                disabled={busy}
                onChange={(event) => onLocationChange(event.target.value)}
              />
              <small className={locationError ? "is-error" : undefined}>
                {locationError ?? "Informe o caminho absoluto de uma pasta existente no host de execução."}
              </small>
            </label>
          ) : null}

          <div className="project-create-dialog__location">
            <span id="project-create-directory-label" className="project-create-dialog__location-title">Diretório do projeto</span>
            <div className="project-create-dialog__folder-pick" title={folder?.trim()}>
              <input
                aria-labelledby="project-create-directory-label"
                value={folder || ""}
                readOnly
                disabled={busy}
                placeholder="Escolha uma pasta..."
                aria-invalid={folderError ? true : undefined}
              />
              <button
                type="button"
                className="icon-button small project-create-dialog__folder-select"
                title={folder ? "Alterar local" : "Escolher pasta..."}
                aria-label={folder ? "Alterar local" : "Escolher pasta..."}
                disabled={busy}
                onClick={() => pickFolder()}
              >
                <FolderPlus size={15} />
              </button>
              <button className="button primary project-create-dialog__submit" type="submit" disabled={createDisabled}>
                {busy ? "Criando..." : "Criar"}
              </button>
            </div>
            {folderError ? (
              <small className="project-create-dialog__error-note" role="alert">{folderError}</small>
            ) : null}
          </div>

          <div className="project-create-dialog__type-context">
            <span className="project-create-dialog__type-name">
              {selectedType?.name ?? (selectedTypeId ? "Tipo indisponível" : "Projeto vazio")}
            </span>
            {selectedType?.description ? <p className="project-create-dialog__type-description">{selectedType.description}</p> : null}
          </div>

          <fieldset className="project-open-target" disabled={busy}>
            <legend>Abrir em</legend>
            <label><input type="radio" name="project-create-target" checked={target === "current"} onChange={() => onTargetChange("current")} /> Tela atual</label>
            <label><input type="radio" name="project-create-target" checked={target === "new"} onChange={() => onTargetChange("new")} /> {newTargetLabel}</label>
            <label className="project-open-target__remember"><input className="checkbox-sm" type="checkbox" checked={rememberChoice} onChange={(event) => onRememberChoiceChange(event.target.checked)} /> Usar esta opção como padrão</label>
          </fieldset>

          <p className="project-create-dialog__config-note">
            <Info size={13} />
            <span>O tinyIde criará <code>.tinyide/settings.json</code> para as configurações locais do projeto.</span>
          </p>

          {busy && progress ? (
            <div role="status" aria-live="polite" className="project-create-dialog__progress">
              <span aria-hidden="true">◌</span> {progress.message}
              {progress.output ? <pre>{progress.output}</pre> : null}
            </div>
          ) : null}

          <div className="project-create-dialog__actions">
            <button className="button secondary" type="button" disabled={busy} onClick={onClose}>Cancelar</button>
          </div>
        </form>
      </section>
    </div>
  );
}

