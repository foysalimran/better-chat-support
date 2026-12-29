import Editor from "@monaco-editor/react";
import { __ } from "../utils/i18n";

/**
 * Monaco-based code editor used by the Custom CSS / JavaScript settings fields.
 *
 * @monaco-editor/react lazy-loads the Monaco core at runtime (via its loader),
 * so the admin bundle stays small and the heavy editor only initialises when the
 * Settings page renders — not on every admin page. A styled placeholder is shown
 * while Monaco initialises so there is no blank flash.
 *
 * The value/onChange contract is identical to the previous <textarea>, so saving,
 * updating and the live preview keep working exactly as before.
 */
export default function CodeEditor({ language, value = "", onChange, label, height = 260 }) {
  return (
    <div className="rounded overflow-hidden border border-gray-700 bg-[#1e1e1e]">
      {/* Language label bar — mirrors the previous editor chrome. */}
      <div className="text-gray-400 text-xs px-3 py-1.5 flex items-center gap-2 border-b border-gray-700">
        <span className="font-mono uppercase tracking-wide">{label}</span>
      </div>

      <Editor
        height={height}
        language={language}
        theme="vs-dark"
        value={value}
        /* Monaco passes (value, event); normalise undefined → "" so the saved
           option is always a string. */
        onChange={(v) => onChange(v ?? "")}
        loading={
          <div className="flex items-center gap-2 text-gray-400 text-sm px-4 py-6">
            <span className="inline-block w-4 h-4 border-2 border-gray-500 border-t-transparent rounded-full animate-spin" />
            {__("Loading editor…")}
          </div>
        }
        options={{
          minimap: { enabled: false },
          fontSize: 13,
          lineNumbers: "on",
          scrollBeyondLastLine: false,
          automaticLayout: true,   // resize with the flex container
          wordWrap: "on",
          tabSize: 2,
          renderLineHighlight: "line",
          smoothScrolling: true,
          padding: { top: 10, bottom: 10 },
          fixedOverflowWidgets: true,
          // Let the page scroll when the cursor is not inside the editor.
          scrollbar: { alwaysConsumeMouseWheel: false },
        }}
      />
    </div>
  );
}
