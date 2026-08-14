window.__ModuleLoader__.load({
  id: "dsh-pin-recall",
  factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;
    Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' });
"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/client/index.ts
var index_exports = {};
__export(index_exports, {
  apply: () => apply,
  inject: () => inject
});
module.exports = __toCommonJS(index_exports);

// src/client/PinActions.tsx
var import_react = require("react");
var btnStyle = (active, pending) => ({
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  height: 28,
  minWidth: 28,
  padding: active ? "0 8px" : 6,
  border: "none",
  borderRadius: 28,
  background: "transparent",
  color: active ? "var(--dsw-alias-label-primary, #2b2b33)" : "var(--dsw-alias-label-tertiary, #8b8b96)",
  cursor: pending ? "default" : "pointer",
  opacity: pending ? 0.4 : 1,
  fontSize: 12,
  lineHeight: "28px"
});
function PinActions({ messageId, togglePin, recallAll }) {
  const [pending, setPending] = (0, import_react.useState)(false);
  const [active, setActive] = (0, import_react.useState)(false);
  const [error, setError] = (0, import_react.useState)(null);
  const alive = (0, import_react.useRef)(true);
  (0, import_react.useEffect)(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const onToggle = (0, import_react.useCallback)(() => {
    setPending(true);
    setError(null);
    void togglePin(messageId).then((outcome) => {
      if (!alive.current) return;
      setPending(false);
      if (outcome === "pinned") {
        setActive(true);
        return;
      }
      if (outcome === "unpinned") {
        setActive(false);
        return;
      }
      setError(outcome);
    });
  }, [messageId, togglePin]);
  const onRecall = (0, import_react.useCallback)(() => {
    setPending(true);
    setError(null);
    void recallAll().then((failure) => {
      if (!alive.current) return;
      setPending(false);
      if (failure === null) return;
      setError(failure);
    });
  }, [recallAll]);
  const pinLabel = active ? "\u53D6\u6D88\u9489\u4F4F" : "\u9489\u4F4F\u6B64\u56DE\u590D";
  return (0, import_react.createElement)(
    "span",
    { style: { display: "inline-flex", alignItems: "center", gap: 2 } },
    (0, import_react.createElement)(
      "button",
      {
        type: "button",
        title: pinLabel,
        "aria-label": pinLabel,
        "aria-pressed": active,
        disabled: pending,
        onClick: onToggle,
        style: btnStyle(active, pending)
      },
      (0, import_react.createElement)(
        "svg",
        {
          width: 16,
          height: 16,
          viewBox: "0 0 16 16",
          fill: "none",
          "aria-hidden": true
        },
        (0, import_react.createElement)("path", {
          d: "M8.5 1.5 10 5.2l4 .3-3.1 2.6.9 3.9L8.5 10l-3.3 2 0.9-3.9L3 5.5l4-.3L8.5 1.5Z",
          fill: active ? "currentColor" : "none",
          stroke: "currentColor",
          strokeWidth: 1.2,
          strokeLinejoin: "round"
        })
      )
    ),
    (0, import_react.createElement)(
      "button",
      {
        type: "button",
        title: "\u53EC\u56DE\u5168\u90E8\u9489\u4F4F\u5185\u5BB9\u5E76\u7EE7\u7EED",
        "aria-label": "\u53EC\u56DE\u9489\u4F4F",
        disabled: pending,
        onClick: onRecall,
        style: btnStyle(false, pending)
      },
      "\u53EC\u56DE"
    ),
    error === null ? null : (0, import_react.createElement)(
      "span",
      {
        style: {
          color: "var(--dsw-alias-state-error-primary, #c62828)",
          fontSize: 12,
          maxWidth: 160,
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap"
        },
        title: error
      },
      error
    )
  );
}

// src/client/index.ts
var inject = ["slots", "remote", "remote.commands"];
async function runCommand(execute, sessionId, line) {
  const result = await execute(sessionId, line);
  if (!result.ok) return { ok: false, error: `${result.error.message} (${result.error.code})` };
  if (result.value === void 0) return { ok: false, error: `unknown command: ${line}` };
  const text = result.value.result?.text ?? "";
  if (result.value.result?.kind === "error") {
    return { ok: false, error: text.length > 0 ? text : "command failed" };
  }
  return { ok: true, text };
}
function apply(ctx) {
  ctx.slots.inject("conversation.chat.assistant-actions", () => {
    const dispose = ctx.slots.register({
      name: "conversation.chat.assistant-actions",
      id: "pin-recall",
      order: 20,
      inject: (sessionId) => ({
        togglePin: async (messageId) => {
          const result = await runCommand(
            ctx.remote.commands.execute,
            sessionId,
            `/pin msg ${messageId}`
          );
          if (!result.ok) return result.error;
          if (result.text.startsWith("Unpinned ")) return "unpinned";
          if (result.text.startsWith("Pinned ")) return "pinned";
          return result.text.length > 0 ? result.text : "unexpected pin result";
        },
        recallAll: async () => {
          const result = await runCommand(ctx.remote.commands.execute, sessionId, "/recall");
          return result.ok ? null : result.error;
        }
      })
    }, PinActions);
    return dispose;
  });
}

    return module.exports;
  }
});
