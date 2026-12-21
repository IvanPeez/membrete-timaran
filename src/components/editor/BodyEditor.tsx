"use client";

import { TableKit } from "@tiptap/extension-table";
import { Placeholder } from "@tiptap/extensions";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { useEffect, useRef } from "react";

/**
 * Editor del cuerpo de la carta. Su HTML alimenta la vista previa (con debounce
 * en AppShell), el PDF y el DOCX. Al cambiar `docKey` se carga un documento nuevo.
 */
export function BodyEditor({
  docKey,
  initialHtml,
  onChange,
}: {
  docKey: number;
  initialHtml: string;
  onChange: (html: string) => void;
}) {
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        code: false,
        codeBlock: false,
        horizontalRule: false,
        link: { openOnClick: false, autolink: true },
      }),
      TableKit.configure({ table: { resizable: false } }),
      Placeholder.configure({ placeholder: "Escribe aquí el cuerpo de la carta." }),
    ],
    content: initialHtml,
    editorProps: {
      attributes: { "aria-label": "Cuerpo de la carta", "aria-multiline": "true", role: "textbox" },
    },
    onUpdate: ({ editor }) => onChangeRef.current(editor.isEmpty ? "" : editor.getHTML()),
  });

  // Documento nuevo (importado, muestra o redacción desde cero).
  const ultimaKey = useRef(docKey);
  useEffect(() => {
    if (!editor || ultimaKey.current === docKey) return;
    ultimaKey.current = docKey;
    editor.commands.setContent(initialHtml, { emitUpdate: false });
  }, [editor, docKey, initialHtml]);

  return (
    <div className="rounded-panel border border-border focus-within:border-fg-soft">
      {editor ? <Toolbar editor={editor} /> : <div className="h-12 border-b border-border" aria-hidden />}
      <EditorContent
        editor={editor}
        className="editor-cuerpo max-h-[60vh] min-h-48 overflow-y-auto px-4 py-4 [&_.ProseMirror]:min-h-40"
      />
    </div>
  );
}

// Se monta solo con el editor listo: así useEditorState se suscribe desde el inicio.
function Toolbar({ editor }: { editor: Editor }) {
  const estado = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      negrita: e.isActive("bold"),
      cursiva: e.isActive("italic"),
      subrayado: e.isActive("underline"),
      titulo: e.isActive("heading", { level: 2 }),
      vinetas: e.isActive("bulletList"),
      numerada: e.isActive("orderedList"),
      deshacer: e.can().undo(),
      rehacer: e.can().redo(),
    }),
  });
  const c = () => editor.chain().focus();

  return (
    <div role="toolbar" aria-label="Formato del texto" className="flex flex-wrap items-center gap-0.5 border-b border-border px-2 py-2">
      <Boton etiqueta="Negrita" activo={estado.negrita} onClick={() => c().toggleBold().run()}>
        <span className="font-medium">N</span>
      </Boton>
      <Boton etiqueta="Cursiva" activo={estado.cursiva} onClick={() => c().toggleItalic().run()}>
        <span className="italic">K</span>
      </Boton>
      <Boton etiqueta="Subrayado" activo={estado.subrayado} onClick={() => c().toggleUnderline().run()}>
        <span className="underline underline-offset-2">S</span>
      </Boton>
      <Separador />
      <Boton etiqueta="Título" activo={estado.titulo} onClick={() => c().toggleHeading({ level: 2 }).run()}>
        Título
      </Boton>
      <Boton etiqueta="Lista con viñetas" activo={estado.vinetas} onClick={() => c().toggleBulletList().run()}>
        Viñetas
      </Boton>
      <Boton etiqueta="Lista numerada" activo={estado.numerada} onClick={() => c().toggleOrderedList().run()}>
        1. 2. 3.
      </Boton>
      <span className="ml-auto flex gap-1">
        <Boton etiqueta="Deshacer" disabled={!estado.deshacer} onClick={() => c().undo().run()}>
          <Flecha />
        </Boton>
        <Boton etiqueta="Rehacer" disabled={!estado.rehacer} onClick={() => c().redo().run()}>
          <Flecha className="-scale-x-100" />
        </Boton>
      </span>
    </div>
  );
}

function Flecha({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={`size-4 ${className}`} fill="none" stroke="currentColor" strokeWidth="1.25" aria-hidden>
      <path d="M5.5 3.5 2.5 6.5l3 3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M2.5 6.5h7a4 4 0 0 1 0 8H7" strokeLinecap="round" />
    </svg>
  );
}

function Separador() {
  return <span className="mx-1 h-4 w-px bg-border" aria-hidden />;
}

function Boton({
  etiqueta,
  activo,
  disabled,
  onClick,
  children,
}: {
  etiqueta: string;
  activo?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={etiqueta}
      title={etiqueta}
      aria-pressed={activo === undefined ? undefined : activo}
      disabled={disabled}
      // mousedown no quita el foco del editor (la selección se mantiene).
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={
        "inline-flex h-8 min-w-8 items-center justify-center rounded-full px-2 text-xs " +
        "transition-transform duration-100 ease-out active:scale-[0.97] motion-reduce:active:scale-100 " +
        "disabled:pointer-events-none disabled:opacity-40 " +
        (activo ? "bg-fg text-bg" : "text-fg-soft hover:text-fg")
      }
    >
      {children}
    </button>
  );
}
