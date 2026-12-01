// The analyzer takes every `static properties` entry for an attribute and every `dispatchEvent` argument for an event, so
// internal state and private events would be published as API (in the manifest, the typings and docs/api.md). This
// plugin keeps what is public:
//
// - a `state: true` property, and a member tagged `@ignore` in its JSDoc (what a parent sets on its child), becomes
//   `protected` in the manifest;
// - only a public member keeps its attribute;
// - only an event described by `@fires` is listed.

const HIDDEN_TAGS = new Set(["ignore", "internal"]);

export function publicApiPlugin() {
  /** Class name to the names of its members that are not public. */
  const hidden = new Map();

  return {
    name: "camo-public-api",

    analyzePhase({ ts, node }) {
      if (!ts.isClassDeclaration(node) || node.name === undefined) return;
      const names = new Set();
      for (const member of node.members) {
        if (member.name === undefined) continue;
        if (ts.getJSDocTags(member).some((t) => HIDDEN_TAGS.has(t.tagName.text))) {
          names.add(member.name.getText());
        }
        const isStatic = member.modifiers?.some((m) => m.kind === ts.SyntaxKind.StaticKeyword);
        if (!isStatic || member.name.getText() !== "properties" || !member.initializer) continue;
        for (const property of member.initializer.properties ?? []) {
          const options = property.initializer?.properties ?? [];
          const state = options.some(
            (o) =>
              o.name?.getText() === "state" && o.initializer?.kind === ts.SyntaxKind.TrueKeyword,
          );
          if (state) names.add(property.name.getText());
        }
      }
      hidden.set(node.name.getText(), names);
    },

    // Runs after inheritance is applied, so an inherited member is judged by the class that declares it.
    packageLinkPhase({ customElementsManifest }) {
      for (const module of customElementsManifest.modules) {
        for (const declaration of module.declarations ?? []) {
          const isHidden = (member) =>
            hidden.get(member.inheritedFrom?.name ?? declaration.name)?.has(member.name) === true;
          const closed = new Set();
          for (const member of declaration.members ?? []) {
            if (isHidden(member)) member.privacy = "protected";
            if ((member.privacy ?? "public") !== "public") closed.add(member.name);
          }
          if (declaration.attributes) {
            declaration.attributes = declaration.attributes.filter((a) => !closed.has(a.fieldName));
          }
          if (declaration.events) {
            declaration.events = declaration.events.filter((e) => e.description !== undefined);
          }
        }
      }
    },
  };
}
