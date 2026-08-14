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
  width: 28,
  height: 28,
  padding: 4,
  border: "none",
  borderRadius: 28,
  background: "transparent",
  color: active ? "var(--dsw-alias-label-primary, #2b2b33)" : "var(--dsw-alias-label-tertiary, #8b8b96)",
  cursor: pending ? "default" : "pointer",
  opacity: pending ? 0.4 : 1,
  boxSizing: "border-box"
});
var iconProps = {
  width: 20,
  height: 20,
  viewBox: "0 0 16 16",
  fill: "none",
  "aria-hidden": true
};
function StarIcon({ filled }) {
  const outer = "M8 0.9 9.734 5.613 14.753 5.806 10.806 8.912 12.173 13.744 8 10.95 3.827 13.744 5.194 8.912 1.247 5.806 6.266 5.613Z";
  const hole = "M8 2.65 9.264 6.261 13.088 6.347 10.045 8.664 11.145 12.328 8 10.15 4.855 12.328 5.955 8.664 2.912 6.347 6.736 6.261Z";
  return (0, import_react.createElement)(
    "svg",
    iconProps,
    (0, import_react.createElement)("path", {
      d: filled ? outer : `${outer} ${hole}`,
      fill: "currentColor",
      fillRule: filled ? "nonzero" : "evenodd",
      clipRule: filled ? void 0 : "evenodd"
    })
  );
}
function RecallIcon() {
  return (0, import_react.createElement)(
    "svg",
    iconProps,
    (0, import_react.createElement)("path", {
      // ~1.5px stem + arrowhead, sized to fill the 16 box like IconBranchOutline16.
      d: "M12.5 2.25c0-.414-.336-.75-.75-.75s-.75.336-.75.75V9.5H5.56l1.72-1.72a.75.75 0 1 0-1.06-1.06l-3 3a.75.75 0 0 0 0 1.06l3 3a.75.75 0 1 0 1.06-1.06L5.56 11H12.5a.75.75 0 0 0 .75-.75V2.25Z",
      fill: "currentColor"
    })
  );
}
function PinActions({
  messageId,
  checkPinned,
  togglePin,
  recallAll
}) {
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
  (0, import_react.useEffect)(() => {
    let cancelled = false;
    void checkPinned(messageId).then((pinned) => {
      if (cancelled || !alive.current) return;
      setActive(pinned);
    });
    return () => {
      cancelled = true;
    };
  }, [messageId, checkPinned]);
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
    import_react.Fragment,
    null,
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
      (0, import_react.createElement)(StarIcon, { filled: active })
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
      (0, import_react.createElement)(RecallIcon)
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
        checkPinned: async (messageId) => {
          const result = await runCommand(
            ctx.remote.commands.execute,
            sessionId,
            `/pin status ${messageId}`
          );
          if (!result.ok) return false;
          return result.text.startsWith("Pinned ");
        },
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
