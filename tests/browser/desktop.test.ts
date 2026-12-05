// W9's desktop foundations: menu submenus, the split pane, the scrollbar and densities.
import "./helpers.ts";
import { applyTheme, inspectAria } from "@srctool/camouflage-core";
import type {
  CamoCommandPalette,
  CamoDockLayout,
  CamoContextMenuArea,
  CamoDataTable,
  CamoDocumentTabs,
  CamoMenu,
  CamoMenuSubmenu,
  CamoPane,
  CamoResizeDetail,
  CamoScrollbar,
  CamoSelect,
  CamoSplitPane,
} from "@srctool/camouflage-core";
import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { box, mount, settled, SKINS } from "./helpers.ts";

const tick = (ms: number = 50): Promise<void> => new Promise((r) => setTimeout(r, ms));

async function page(skin: string, body: string, dir = "ltr"): Promise<HTMLElement> {
  const root = mount(
    `<div dir="${dir}"><camo-provider skin="${skin}" scheme="light"><div style="padding:24px">${body}</div></camo-provider></div>`,
  );
  await settled(root);
  return root;
}

const q = <T extends Element = HTMLElement>(root: ParentNode, selector: string): T =>
  root.querySelector<T>(selector)!;
const inner = <T extends Element = HTMLElement>(host: Element, selector: string): T =>
  host.shadowRoot!.querySelector<T>(selector)!;

const MENU = `<camo-menu><camo-button slot="anchor" text="Actions"></camo-button>
  <camo-menu-item id="copy" text="Copy"></camo-menu-item>
  <camo-menu-submenu id="reset" text="Reset"><camo-menu-item id="soft" text="Soft"></camo-menu-item><camo-menu-item id="hard" text="Hard"></camo-menu-item>
    <camo-menu-submenu id="more" text="More"><camo-menu-item id="deep" text="Deep"></camo-menu-item></camo-menu-submenu></camo-menu-submenu>
  <camo-menu-item id="paste" text="Paste"></camo-menu-item></camo-menu>`;

async function menu(skin: string, dir = "ltr") {
  const root = await page(skin, MENU, dir);
  const m = q<CamoMenu>(root, "camo-menu");
  await m.show();
  await tick();
  const sub = q<CamoMenuSubmenu>(root, "#reset");
  const popup = (host: Element): HTMLElement => inner(host, ".camo-popup");
  const shown = (host: Element): boolean => popup(host).matches(":popover-open");
  return { root, m, sub, popup, shown };
}

describe.each(SKINS)("menu submenus under %s", (skin) => {
  it("say they open a menu, and walk one level at a time", async () => {
    const { root, sub, shown } = await menu(skin);
    expect(inspectAria(sub)).toMatchObject({
      role: "menuitem",
      label: "Reset",
      hasPopup: "menu",
      expanded: false,
    });
    await userEvent.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(sub);
    // Down passes over the closed child to the next entry of this level.
    await userEvent.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(q(root, "#paste"));
    expect(shown(sub)).toBe(false);
  });

  it("open with Right, close with Left and Escape one level each, and focus their row", async () => {
    const { root, m, sub, shown } = await menu(skin);
    sub.focus();
    await userEvent.keyboard("{ArrowRight}");
    await settled(root);
    expect(shown(sub)).toBe(true);
    expect(document.activeElement).toBe(q(root, "#soft"));
    expect(inspectAria(sub)).toMatchObject({ expanded: true });
    await userEvent.keyboard("{End}");
    const deeper = q<CamoMenuSubmenu>(root, "#more");
    expect(document.activeElement).toBe(deeper);
    await userEvent.keyboard("{Enter}");
    await settled(root);
    expect(document.activeElement).toBe(q(root, "#deep"));
    expect(shown(sub) && shown(deeper)).toBe(true);
    await userEvent.keyboard("{Escape}");
    expect(shown(deeper)).toBe(false);
    expect(shown(sub)).toBe(true);
    expect(document.activeElement).toBe(deeper);
    await userEvent.keyboard("{ArrowLeft}");
    expect(shown(sub)).toBe(false);
    expect(m.open).toBe(true);
    expect(document.activeElement).toBe(sub);
    await userEvent.keyboard("{Escape}");
    await tick();
    expect(m.open).toBe(false);
  });

  it("close the whole chain when an entry is chosen", async () => {
    const { root, m, sub, shown } = await menu(skin);
    let chosen = 0;
    q(root, "#soft").addEventListener("click", () => chosen++);
    sub.click();
    await settled(root);
    await tick();
    q(root, "#soft").click();
    await tick();
    expect(chosen).toBe(1);
    expect(m.open).toBe(false);
    expect(shown(sub)).toBe(false);
  });

  it("open beside the row, level with it, and mirror in right-to-left", async () => {
    for (const dir of ["ltr", "rtl"]) {
      const { root, sub, popup } = await menu(skin, dir);
      sub.focus();
      await userEvent.keyboard(dir === "rtl" ? "{ArrowLeft}" : "{ArrowRight}");
      await settled(root);
      await tick();
      const row = box(sub);
      const child = box(popup(sub));
      // Beside the row where there is room (a wide menu in a narrow window is only kept inside it).
      const room = dir === "ltr" ? window.innerWidth - row.right - 4 : row.left - 4;
      if (room >= child.width) {
        if (dir === "ltr") expect(child.left).toBeGreaterThanOrEqual(row.right - 1);
        else expect(child.right).toBeLessThanOrEqual(row.left + 1);
      }
      expect(child.left).toBeGreaterThanOrEqual(0);
      expect(child.right).toBeLessThanOrEqual(window.innerWidth);
      expect(Math.abs(box(q(root, "#soft")).top - row.top)).toBeLessThan(3);
      q<CamoMenu>(root, "camo-menu").hide();
      await tick();
    }
  });
});

describe("a submenu under the pointer", () => {
  it("opens after a delay, and closes after a grace once another row is reached", async () => {
    const { root, sub, shown } = await menu("minimal");
    await userEvent.hover(sub);
    await tick(80);
    expect(shown(sub)).toBe(false);
    await tick(350);
    expect(shown(sub)).toBe(true);
    // Into the child: it stays.
    await userEvent.hover(q(root, "#soft"));
    await tick(250);
    expect(shown(sub)).toBe(true);
    await userEvent.hover(q(root, "#paste"));
    await tick(300);
    expect(shown(sub)).toBe(false);
  });
});

const SPLIT = (attrs = "", panes = ""): string =>
  `<camo-split-pane ${attrs} style="inline-size:409px;block-size:200px">${
    panes ||
    `<camo-pane id="a" min-size="50" collapsible>A</camo-pane><camo-pane id="b" min-size="100">B</camo-pane>`
  }</camo-split-pane>`;

async function split(skin = "minimal", markup = SPLIT(), dir = "ltr") {
  const root = await page(skin, markup, dir);
  const s = q<CamoSplitPane>(root, "camo-split-pane");
  await settled(root);
  const pane = (id: string): CamoPane => q<CamoPane>(root, `#${id}`);
  const divider = (id = "a"): HTMLElement => inner(pane(id), ".divider");
  const log: CamoResizeDetail[] = [];
  s.addEventListener("camo-resize", (e) => log.push((e as CustomEvent<CamoResizeDetail>).detail));
  return { root, s, pane, divider, log };
}

function drag(handle: HTMLElement, dx: number, dy = 0): void {
  const r = handle.getBoundingClientRect();
  const at = (type: string, x: number, y: number): void =>
    void handle.dispatchEvent(
      new PointerEvent(type, {
        pointerId: 1,
        button: 0,
        clientX: x,
        clientY: y,
        bubbles: true,
        composed: true,
      }),
    );
  at("pointerdown", r.x, r.y);
  at("pointermove", r.x + dx, r.y + dy);
  at("pointerup", r.x + dx, r.y + dy);
}

describe.each(SKINS)("camo-split-pane under %s", (skin) => {
  it("shares its width equally, with a separator that says where it is", async () => {
    const { pane, divider } = await split(skin);
    expect(Math.abs(box(pane("a")).width - box(pane("b")).width)).toBeLessThan(3);
    const d = divider();
    expect(d.getAttribute("role")).toBe("separator");
    expect(d.getAttribute("aria-orientation")).toBe("vertical");
    expect(d.getAttribute("aria-valuenow")).toBe("50");
    expect(d.getAttribute("aria-label")).toBe("Resize panel");
    expect(getComputedStyle(d).cursor).toBe("col-resize");
    // The last pane has no divider.
    expect(getComputedStyle(divider("b")).display).toBe("none");
  });

  it("is dragged, within both minimums, and reports the sizes", async () => {
    const { root, s, pane, divider, log } = await split(skin);
    drag(divider(), 40);
    await settled(root);
    expect(box(pane("a")).width).toBeGreaterThan(box(pane("b")).width + 60);
    expect(log).toHaveLength(1);
    expect(log[0]!.fractions[0]! + log[0]!.fractions[1]!).toBeCloseTo(1, 3);
    drag(divider(), 900);
    await settled(root);
    expect(box(pane("b")).width).toBeCloseTo(100, 0);
    expect(s.fractions[0]).toBeGreaterThan(0.7);
  });
});

describe("camo-split-pane keys and state", () => {
  it("moves by the key step, to the ends, and the other way in right-to-left", async () => {
    for (const dir of ["ltr", "rtl"]) {
      const { root, pane, divider } = await split("minimal", SPLIT(), dir);
      const before = box(pane("a")).width;
      divider().focus();
      await userEvent.keyboard(dir === "rtl" ? "{ArrowLeft}" : "{ArrowRight}");
      await settled(root);
      expect(box(pane("a")).width - before).toBeCloseTo(16, 0);
      await userEvent.keyboard("{Shift>}{ArrowRight}{/Shift}");
      await settled(root);
      expect(box(pane("a")).width - before).toBeCloseTo(dir === "rtl" ? -48 : 80, 0);
      await userEvent.keyboard("{Home}");
      await settled(root);
      // Home goes to the minimum and does not shut a collapsible pane.
      expect(box(pane("a")).width).toBeCloseTo(50, 0);
      await userEvent.keyboard("{End}");
      await settled(root);
      expect(box(pane("b")).width).toBeCloseTo(100, 0);
    }
  });

  it("shuts and restores a collapsible neighbour with Enter, hiding its content", async () => {
    const { root, s, pane, divider } = await split();
    divider().focus();
    await userEvent.keyboard("{Enter}");
    await settled(root);
    expect(s.snapshot()).toEqual({ fractions: [0, 1], collapsed: [0] });
    expect(getComputedStyle(inner(pane("a"), ".content")).display).toBe("none");
    await userEvent.keyboard("{Enter}");
    await settled(root);
    expect(s.fractions[0]).toBeCloseTo(0.5, 2);
  });

  it("keeps a shut pane shut when the split changes size", async () => {
    const { root, s } = await split(
      "minimal",
      SPLIT(
        "",
        `<camo-pane id="a" size="0" collapsible>A</camo-pane><camo-pane id="b" size="1">B</camo-pane>`,
      ),
    );
    s.style.inlineSize = "300px";
    await tick(100);
    await settled(root);
    expect(s.snapshot().collapsed).toEqual([0]);
  });

  it("saves and restores its shares, and a double click puts the pair back", async () => {
    const { root, s, divider } = await split();
    s.fractions = [0.25, 0.75];
    await settled(root);
    expect(s.fractions).toEqual([0.25, 0.75]);
    divider().dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    await settled(root);
    expect(s.fractions).toEqual([0.5, 0.5]);
  });

  it("takes the shares from the attribute, stacks vertically and nests", async () => {
    const nested = `<camo-pane id="a" size="0.25" min-size="20">A</camo-pane><camo-pane id="b" size="0.75"><camo-split-pane><camo-pane id="c">C</camo-pane><camo-pane id="d">D</camo-pane></camo-split-pane></camo-pane>`;
    const { pane, divider } = await split("minimal", SPLIT('axis="vertical"', nested));
    expect(box(pane("b")).height).toBeGreaterThan(box(pane("a")).height * 2.5);
    expect(getComputedStyle(divider()).cursor).toBe("row-resize");
    expect(divider().getAttribute("aria-orientation")).toBe("horizontal");
    expect(box(pane("c")).width).toBeCloseTo(box(pane("d")).width, -1);
    expect(getComputedStyle(divider("c")).cursor).toBe("col-resize");
  });
});

const lines = Array.from({ length: 40 }, (_, i) => `<div style="height:20px">row ${i}</div>`).join(
  "",
);

async function scroller(skin = "minimal", attrs = 'visibility="always"', dir = "ltr") {
  const root = await page(
    skin,
    `<camo-scrollbar ${attrs} label="Log" style="block-size:200px;inline-size:200px">${lines}</camo-scrollbar>`,
    dir,
  );
  const bar = q<CamoScrollbar>(root, "camo-scrollbar");
  await tick(80);
  await settled(root);
  return { root, bar, view: bar.viewport!, thumb: () => inner(bar, ".thumb") };
}

describe.each(SKINS)("camo-scrollbar under %s", (skin) => {
  it("draws a thumb for the share in view, hidden from assistive technology", async () => {
    const { bar, view, thumb } = await scroller(skin);
    // 200 of 800: a quarter.
    expect(box(thumb()).height).toBeCloseTo(50, 0);
    expect(inner(bar, ".bars").getAttribute("aria-hidden")).toBe("true");
    expect(view.getAttribute("role")).toBe("region");
    expect(view.tabIndex).toBe(0);
    expect(getComputedStyle(view).scrollbarWidth).toBe("none");
    // The bar sits on the end edge.
    expect(box(thumb()).right).toBeCloseTo(box(bar).right, 0);
  });
});

describe("camo-scrollbar interaction", () => {
  it("follows the content, is dragged, and pages from its track", async () => {
    const { root, bar, view, thumb } = await scroller();
    view.scrollTop = 600;
    await tick(80);
    await settled(root);
    expect(box(thumb()).bottom).toBeCloseTo(box(bar).bottom, 0);
    const handle = thumb();
    const r = box(handle);
    handle.dispatchEvent(
      new PointerEvent("pointerdown", {
        pointerId: 1,
        button: 0,
        clientY: r.top + 5,
        bubbles: true,
        composed: true,
      }),
    );
    window.dispatchEvent(new PointerEvent("pointermove", { pointerId: 1, clientY: r.top - 70 }));
    window.dispatchEvent(new PointerEvent("pointerup", { pointerId: 1 }));
    await tick(80);
    expect(view.scrollTop).toBeCloseTo(300, -1);
    const track = inner(bar, ".track");
    track.dispatchEvent(
      new PointerEvent("pointerdown", {
        pointerId: 1,
        button: 0,
        clientY: box(bar).top + 2,
        bubbles: true,
        composed: true,
      }),
    );
    expect(view.scrollTop).toBeCloseTo(100, -1);
  });

  it("shows while scrolling and hides after the delay", async () => {
    const root = await page(
      "minimal",
      `<camo-scrollbar style="block-size:200px;--camo-scrollbar-hide-delay:200ms">${lines}</camo-scrollbar>`,
    );
    const bar = q<CamoScrollbar>(root, "camo-scrollbar");
    await tick(80);
    const visible = (): boolean => inner(bar, ".track").classList.contains("visible");
    expect(visible()).toBe(false);
    bar.viewport!.scrollTop = 100;
    await tick(60);
    expect(visible()).toBe(true);
    await tick(1400);
    expect(visible()).toBe(false);
  });

  it("sits on the left in right-to-left, and draws nothing when all is in view", async () => {
    const { bar, thumb } = await scroller("minimal", 'visibility="always"', "rtl");
    expect(box(thumb()).left).toBeCloseTo(box(bar).left, 0);
    const root = await page(
      "minimal",
      `<camo-scrollbar style="block-size:200px">short</camo-scrollbar>`,
    );
    await tick(80);
    expect(q(root, "camo-scrollbar").shadowRoot!.querySelector(".track")).toBeNull();
  });
});

describe("the provider's density", () => {
  it.each([
    ["xs", 24],
    ["sm", 32],
    ["md", 40],
    ["lg", 48],
  ])("%s is %ipx in Carbon and Fluent, and nothing in Minimal", async (density, height) => {
    for (const skin of ["carbon", "fluent", "minimal"]) {
      const root = mount(
        `<camo-provider skin="${skin}" density="${density}"><camo-button text="Go"></camo-button></camo-provider>`,
      );
      await settled(root);
      expect(box(q(root, "camo-button")).height).toBe(skin === "minimal" ? 40 : height);
    }
  });

  it("sizes rows, menu items and fields too, never below their content", async () => {
    const measure = async (density: string): Promise<number[]> => {
      const root = mount(
        `<camo-provider skin="carbon" density="${density}"><camo-list-item headline="main" clickable></camo-list-item><camo-text-field label="Branch"></camo-text-field></camo-provider>`,
      );
      await settled(root);
      return [
        box(inner(q(root, "camo-list-item"), ".row")).height,
        box(inner(q(root, "camo-text-field"), ".box")).height,
      ];
    };
    const [xsRow, xsField] = await measure("xs");
    const [lgRow, lgField] = await measure("lg");
    expect(lgRow).toBe(48);
    expect(xsRow).toBeLessThanOrEqual(36);
    expect(lgField).toBeCloseTo(48, -0.5);
    expect(xsField).toBeLessThanOrEqual(28);
  });
});

describe.each(SKINS)("Camouflage's own scroll containers under %s", (skin) => {
  const bars = (area: Element): number => area.shadowRoot!.querySelectorAll(".track").length;

  it("a data table, a select list and a long menu get the drawn scrollbar, with no extra tab stop", async () => {
    const options = Array.from(
      { length: 40 },
      (_, i) => `<camo-option value="${i}" label="Option ${i}"></camo-option>`,
    );
    const items = Array.from(
      { length: 60 },
      (_, i) => `<camo-menu-item text="Item ${i}"></camo-menu-item>`,
    );
    const root = await page(
      skin,
      `<camo-data-table caption="Rows" style="block-size: 160px"></camo-data-table>
       <camo-select label="Pick" presentation="menu">${options.join("")}</camo-select>
       <camo-menu><camo-button slot="anchor" text="Long"></camo-button>${items.join("")}</camo-menu>`,
    );

    const table = q<CamoDataTable>(root, "camo-data-table");
    table.columns = [{ key: "id", header: "Id" }];
    table.rows = Array.from({ length: 30 }, (_, id) => ({ id }));
    await settled(root);
    await tick(80);
    const inTable = inner(table, "camo-scrollbar");
    // Measured once it has a size, which a busy machine takes longer to give.
    await expect.poll(() => bars(inTable)).toBe(1);
    expect(inner(inTable, ".viewport").getAttribute("tabindex")).toBe("-1");

    const select = q<CamoSelect>(root, "camo-select");
    await select.show();
    await tick(80);
    await expect.poll(() => bars(inner(select, "camo-scrollbar"))).toBe(1);
    select.hide();

    const m = q<CamoMenu>(root, "camo-menu");
    await m.show("last");
    await tick(80);
    const inMenu = inner(m, "camo-scrollbar");
    // Measured once it has a size, which a busy machine takes longer to give.
    await expect.poll(() => bars(inMenu)).toBe(1);
    expect(box(inMenu).height).toBeLessThanOrEqual(window.innerHeight);
    // The focused last item was scrolled into view.
    expect(inner(inMenu, ".viewport").scrollTop).toBeGreaterThan(0);
  });
});

describe.each(SKINS)("the context menu area under %s", (skin) => {
  const AREA = `<camo-context-menu-area><button id="row">report.pdf</button>
    <camo-menu-item slot="items" id="copy" text="Copy"></camo-menu-item>
    <camo-menu-submenu slot="items" id="reset" text="Reset"><camo-menu-item id="soft" text="Soft"></camo-menu-item></camo-menu-submenu>
    </camo-context-menu-area><p id="outside">outside</p>`;
  const setup = async () => {
    const root = await page(skin, AREA);
    const area = q<CamoContextMenuArea>(root, "camo-context-menu-area");
    const menu = inner<CamoMenu>(area, "camo-menu");
    const popup = inner(menu, ".camo-popup");
    return { root, area, popup, shown: () => popup.matches(":popover-open") };
  };
  const ask = (target: Element, x: number, y: number): boolean =>
    target.dispatchEvent(
      new MouseEvent("contextmenu", {
        clientX: x,
        clientY: y,
        bubbles: true,
        composed: true,
        cancelable: true,
      }),
    );

  it("opens at the pointer instead of the browser's menu, only inside the area", async () => {
    const { root, popup, shown } = await setup();
    expect(ask(q(root, "#outside"), 50, 50)).toBe(true);
    expect(shown()).toBe(false);
    expect(ask(q(root, "#row"), 60, 70)).toBe(false);
    await tick(80);
    expect(shown()).toBe(true);
    expect(box(popup).x).toBeCloseTo(60, 0);
    expect(box(popup).y).toBeCloseTo(74, 0);
    expect(document.activeElement).toBe(q(root, "#copy"));
    await userEvent.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(q(root, "#reset"));
    await userEvent.keyboard("{ArrowRight}");
    await tick(80);
    expect(document.activeElement).toBe(q(root, "#soft"));
  });

  it("opens from Shift+F10 under what has focus, and gives focus back", async () => {
    const { root, shown } = await setup();
    q(root, "#row").focus();
    await userEvent.keyboard("{Shift>}{F10}{/Shift}");
    await tick(80);
    expect(shown()).toBe(true);
    await userEvent.keyboard("{Escape}");
    await tick(80);
    expect(shown()).toBe(false);
    expect(document.activeElement).toBe(q(root, "#row"));
  });

  it("closes on choosing, opens on a long press, and does nothing when disabled", async () => {
    const { root, area, shown } = await setup();
    const row = q(root, "#row");
    row.dispatchEvent(
      new PointerEvent("pointerdown", {
        pointerType: "touch",
        clientX: 40,
        clientY: 40,
        bubbles: true,
        composed: true,
      }),
    );
    await tick(600);
    expect(shown()).toBe(true);
    q(root, "#copy").click();
    await tick(80);
    expect(shown()).toBe(false);
    area.disabled = true;
    expect(ask(row, 10, 10)).toBe(true);
  });
});

describe.each(SKINS)("speed search under %s", (skin) => {
  const status = (host: Element): string =>
    inner(host, '[part="speed-search"]').textContent!.replace(/\s+/g, " ").trim();
  const NODES = [
    {
      key: "src",
      label: "src",
      children: [
        { key: "login", label: "featureLogin", children: [] },
        { key: "home", label: "featureHome", children: [] },
      ],
    },
    { key: "docs", label: "docs", children: [] },
  ];

  it("filters a tree, keeps the way to the match, marks it and clears", async () => {
    const root = await page(skin, `<camo-tree caption="Files" speed-search></camo-tree>`);
    const tree = q<HTMLElement & { nodes: unknown; updateComplete: Promise<boolean> }>(
      root,
      "camo-tree",
    );
    tree.nodes = NODES;
    await settled(root);
    const rows = (): HTMLElement[] => [...tree.shadowRoot!.querySelectorAll<HTMLElement>("li")];
    rows()[0]!.focus();
    await userEvent.keyboard("fLog");
    await tick();
    expect(rows().map((r) => r.dataset["key"])).toEqual(["src", "login"]);
    expect([...tree.shadowRoot!.querySelectorAll("mark")].map((m) => m.textContent)).toEqual([
      "f",
      "Log",
    ]);
    expect(tree.shadowRoot!.activeElement).toBe(rows()[1]);
    expect(status(tree)).toBe("fLog 1 match");
    await userEvent.keyboard("{Escape}");
    await tick();
    // The focused node stays in view: its parent stays open.
    expect(rows().map((r) => r.dataset["key"])).toEqual(["src", "login", "home", "docs"]);
    expect(status(tree)).toBe("");
  });

  it("filters table rows and still reports the app's row", async () => {
    const root = await page(
      skin,
      `<camo-data-table caption="People" speed-search style="block-size: 240px"></camo-data-table>`,
    );
    const table = q<CamoDataTable>(root, "camo-data-table");
    table.columns = [{ key: "name", header: "Name" }];
    table.rows = ["Ada", "Grace", "Linus"].map((name) => ({ id: name, name }));
    await settled(root);
    const rows = (): HTMLElement[] => [
      ...table.shadowRoot!.querySelectorAll<HTMLElement>("tbody tr"),
    ];
    rows()[0]!.focus();
    await userEvent.keyboard("lin");
    await tick(80);
    expect(rows().map((r) => r.dataset["key"])).toEqual(["Linus"]);
    let clicked = "";
    table.addEventListener("camo-row-click", (e) => (clicked = (e as CustomEvent).detail.row.name));
    await userEvent.keyboard("{Enter}");
    expect(clicked).toBe("Linus");
    await userEvent.keyboard("x");
    await tick(80);
    expect(rows()).toHaveLength(0);
    expect(status(table)).toBe("linx No matches");
    await userEvent.keyboard("{Backspace}");
    await tick(80);
    expect(rows()).toHaveLength(1);
  });

  it("filters a menu, and Escape clears before it closes", async () => {
    const root = await page(
      skin,
      `<camo-menu speed-search><camo-button slot="anchor" text="Go"></camo-button>
        <camo-menu-item text="Copy"></camo-menu-item><camo-menu-item text="Cherry pick"></camo-menu-item><camo-menu-item text="Rebase"></camo-menu-item></camo-menu>`,
    );
    const m = q<CamoMenu>(root, "camo-menu");
    await m.show();
    await tick();
    const shown = (): string[] =>
      [...m.querySelectorAll<HTMLElement>("camo-menu-item")]
        .filter((i) => i.style.display !== "none")
        .map((i) => i.getAttribute("text")!);
    await userEvent.keyboard("pick");
    await tick();
    expect(shown()).toEqual(["Cherry pick"]);
    expect((document.activeElement as HTMLElement).getAttribute("text")).toBe("Cherry pick");
    expect(document.activeElement!.shadowRoot!.querySelector("mark")!.textContent).toBe("pick");
    await userEvent.keyboard("{Escape}");
    await tick();
    expect(shown()).toHaveLength(3);
    expect(m.open).toBe(true);
    await userEvent.keyboard("{Escape}");
    await tick(80);
    expect(m.open).toBe(false);
  });
});

describe.each(SKINS)("document tabs under %s", (skin) => {
  type Doc = { id: string; title: string; modified?: boolean };
  const setup = async (count = 3, width = 900) => {
    const root = await page(
      skin,
      `<div style="inline-size:${width}px"><camo-document-tabs label="Files" value="d0"></camo-document-tabs></div>`,
    );
    const tabs = q<CamoDocumentTabs>(root, "camo-document-tabs");
    const documents: Doc[] = Array.from({ length: count }, (_, i) => ({
      id: `d${i}`,
      title: `file-${i}.ts`,
    }));
    documents[1]!.modified = true;
    tabs.documents = documents;
    await settled(root);
    await tick(80);
    const all = (): HTMLElement[] => [
      ...tabs.shadowRoot!.querySelectorAll<HTMLElement>("camo-document-tab"),
    ];
    const ids = (): string[] => all().map((t) => t.getAttribute("value")!);
    const closed: string[] = [];
    tabs.addEventListener("camo-document-close", (e) => closed.push((e as CustomEvent).detail.id));
    return { tabs, all, ids, closed };
  };

  it("is a tablist whose tabs say their place and that they are modified, with one tab stop", async () => {
    const { tabs, all } = await setup();
    expect(inner(tabs, '[role="tablist"]').getAttribute("aria-label")).toBe("Files");
    expect(inspectAria(all()[1]!)).toMatchObject({ role: "tab", label: "file-1.ts, modified" });
    expect(all().map((t) => t.tabIndex)).toEqual([0, -1, -1]);
  });

  it("offers close, pin and move in every tab's menu from the keyboard, in the theme's words", async () => {
    const { tabs, all, ids, closed } = await setup();
    const menuItems = (): HTMLElement[] => [
      ...tabs.shadowRoot!.querySelectorAll<HTMLElement>("camo-menu-item"),
    ];
    const item = (text: string): HTMLElement =>
      menuItems().find((m) => m.getAttribute("text") === text)!;
    const open = async (i: number): Promise<void> => {
      all()[i]!.focus();
      await userEvent.keyboard("{Shift>}{F10}{/Shift}");
      await tick(80);
    };
    await open(0);
    expect(menuItems().map((m) => m.getAttribute("text"))).toEqual([
      "Close",
      "Pin",
      "Move earlier",
      "Move later",
    ]);
    expect(item("Move earlier").hasAttribute("disabled")).toBe(true);
    item("Move later").click();
    await tick(80);
    expect(ids()).toEqual(["d1", "d0", "d2"]);
    await open(1);
    item("Pin").click();
    await tick(80);
    expect(ids()).toEqual(["d0", "d1", "d2"]);
    await open(0);
    expect(menuItems().map((m) => m.getAttribute("text"))).toEqual([
      "Unpin",
      "Move earlier",
      "Move later",
    ]);
    expect(item("Move later").hasAttribute("disabled")).toBe(true);
    item("Unpin").click();
    await tick(80);
    await open(2);
    item("Close").click();
    expect(closed).toEqual(["d2"]);
    applyTheme(q(tabs.getRootNode() as unknown as HTMLElement, "camo-provider"), {
      components: { documentTabs: { close: "Schließen", moveLater: "Später" } },
    });
    await open(1);
    expect(menuItems().map((m) => m.getAttribute("text"))).toEqual([
      "Schließen",
      "Pin",
      "Move earlier",
      "Später",
    ]);
  });

  it("picks by click and arrows, and asks to close by button, Delete and middle click", async () => {
    const { tabs, all, closed } = await setup();
    all()[0]!.focus();
    await userEvent.keyboard("{ArrowRight}");
    await tick();
    expect(tabs.value).toBe("d1");
    await userEvent.click(all()[2]!);
    expect(tabs.value).toBe("d2");
    await userEvent.keyboard("{Delete}");
    tabs.shadowRoot!.querySelector<HTMLElement>('.doc[data-id="d2"] .close')!.click();
    all()[0]!.dispatchEvent(
      new MouseEvent("auxclick", { button: 1, bubbles: true, composed: true, cancelable: true }),
    );
    expect(closed).toEqual(["d2", "d2", "d0"]);
    expect(tabs.value).toBe("d2");
  });

  it("reorders by keyboard and by drag, keeping pinned tabs first", async () => {
    const { tabs, all, ids } = await setup();
    all()[0]!.focus();
    await userEvent.keyboard("{Alt>}{ArrowRight}{/Alt}");
    await tick();
    expect(ids()).toEqual(["d1", "d0", "d2"]);
    expect(tabs.shadowRoot!.activeElement).toBe(all()[1]);
    tabs.pin("d2");
    await tick();
    expect(ids()).toEqual(["d2", "d1", "d0"]);
    tabs.move("d0", 0);
    await tick();
    expect(ids()).toEqual(["d2", "d0", "d1"]);
    const from = all()[2]!.getBoundingClientRect();
    const to = all()[1]!.getBoundingClientRect();
    const at = (x: number) => ({
      clientX: x,
      clientY: from.y + 5,
      button: 0,
      pointerType: "mouse",
      bubbles: true,
      composed: true,
    });
    all()[2]!.dispatchEvent(new PointerEvent("pointerdown", at(from.x + from.width / 2)));
    window.dispatchEvent(new PointerEvent("pointermove", at(to.x + 2)));
    window.dispatchEvent(new PointerEvent("pointerup", at(to.x + 2)));
    await tick();
    expect(tabs.snapshot()).toEqual({ order: ["d2", "d1", "d0"], pinned: ["d2"] });
  });

  it("lists every document when they do not fit, and opens the app's context menu", async () => {
    const { tabs, all } = await setup(20, 400);
    await tick(80);
    const more = inner(tabs, ".more");
    expect(more).not.toBeNull();
    more.click();
    await tick(80);
    const entries = (): HTMLElement[] => [
      ...tabs.shadowRoot!.querySelectorAll<HTMLElement>("camo-menu-item"),
    ];
    expect(entries()).toHaveLength(20);
    entries()[19]!.click();
    await tick(80);
    expect(tabs.value).toBe("d19");
    const row = inner(tabs, ".row").getBoundingClientRect();
    const last = all()[19]!.getBoundingClientRect();
    expect(last.right).toBeLessThanOrEqual(row.right + 1);
    let pinned = "";
    tabs.actions = (d) => [{ text: "Pin", onSelect: () => (pinned = d.id) }];
    all()[19]!.dispatchEvent(
      new MouseEvent("contextmenu", {
        clientX: 50,
        clientY: 50,
        bubbles: true,
        composed: true,
        cancelable: true,
      }),
    );
    await tick(80);
    entries()[0]!.click();
    expect(pinned).toBe("d19");
  });
});

describe.each(SKINS)("table columns the user arranges, under %s", (skin) => {
  const setup = async (dir = "ltr") => {
    const root = await page(
      skin,
      `<div style="inline-size:600px"><camo-data-table caption="Commits" column-controls style="block-size:240px"></camo-data-table></div>`,
      dir,
    );
    const table = q<CamoDataTable>(root, "camo-data-table");
    table.columns = [
      { key: "message", header: "Message", sortable: true },
      { key: "author", header: "Author", minWidth: 80 },
      { key: "date", header: "Date" },
    ];
    table.rows = [
      {
        id: "1",
        message: "Fix the thing that broke when the other thing changed",
        author: "Ada",
        date: "Today",
      },
    ];
    await settled(root);
    const heads = (): HTMLElement[] => [...table.shadowRoot!.querySelectorAll<HTMLElement>("th")];
    const keys = (): string[] => heads().map((h) => h.dataset["key"]!);
    let changes = 0;
    table.addEventListener("camo-columns-change", () => changes++);
    return { table, heads, keys, changes: () => changes };
  };
  const press = (target: Element, x: number) =>
    target.dispatchEvent(
      new PointerEvent("pointerdown", {
        clientX: x,
        button: 0,
        pointerType: "mouse",
        bubbles: true,
        composed: true,
        cancelable: true,
      }),
    );
  const drag = (to: number) => {
    window.dispatchEvent(new PointerEvent("pointermove", { clientX: to }));
    window.dispatchEvent(new PointerEvent("pointerup", { clientX: to }));
  };

  it("resizes by dragging the edge, to no less than the minimum, and fits on a double click", async () => {
    const { table, heads, changes } = await setup();
    const edge = (): Element => heads()[1]!.querySelector(".resize")!;
    const start = box(heads()[1]!);
    press(edge(), start.right);
    drag(start.right + 50);
    await tick();
    expect(box(heads()[1]!).width).toBeCloseTo(start.width + 50, -0.7);
    press(edge(), box(heads()[1]!).right);
    drag(0);
    await tick();
    expect(table.columnState.widths!["author"]).toBe(80);
    expect(changes()).toBeGreaterThan(1);
    edge().dispatchEvent(new MouseEvent("dblclick", { bubbles: true, composed: true }));
    await tick();
    expect(table.columnState.widths!["author"]).toBeGreaterThanOrEqual(80);
    expect(table.columnState.widths!["author"]).toBeLessThan(120);
  });

  it("moves between headers, moves and resizes columns by keyboard, and sorts with Enter", async () => {
    const { table, heads, keys } = await setup();
    let sorted = "";
    table.addEventListener(
      "camo-sort-change",
      (e) => (sorted = (e as CustomEvent).detail.columnKey),
    );
    expect(heads().map((h) => h.tabIndex)).toEqual([0, -1, -1]);
    heads()[0]!.focus();
    await userEvent.keyboard("{Enter}");
    expect(sorted).toBe("message");
    await userEvent.keyboard("{Alt>}{ArrowRight}{/Alt}");
    await tick();
    expect(keys()).toEqual(["author", "message", "date"]);
    expect(table.shadowRoot!.activeElement).toBe(heads()[1]);
    const width = box(heads()[1]!).width;
    await userEvent.keyboard("{Control>}{ArrowRight}{/Control}");
    await tick();
    expect(table.columnState.widths!["message"]).toBe(Math.round(width + 16));
    await userEvent.keyboard("{ArrowRight}");
    await tick();
    expect(table.shadowRoot!.activeElement).toBe(heads()[2]);
  });

  it("moves a column earlier or later from the header menu, and not past the ends", async () => {
    const { table, heads, keys } = await setup();
    const item = (text: string): HTMLElement =>
      table.shadowRoot!.querySelector<HTMLElement>(`camo-menu-item[text="${text}"]`)!;
    heads()[0]!.focus();
    await userEvent.keyboard("{Shift>}{F10}{/Shift}");
    await tick(80);
    expect(item("Move earlier").hasAttribute("disabled")).toBe(true);
    item("Move later").click();
    await tick(80);
    expect(keys()).toEqual(["author", "message", "date"]);
    heads()[2]!.focus();
    await userEvent.keyboard("{Shift>}{F10}{/Shift}");
    await tick(80);
    expect(item("Move later").hasAttribute("disabled")).toBe(true);
    item("Move earlier").click();
    await tick(80);
    expect(keys()).toEqual(["author", "date", "message"]);
  });

  it("reorders by drag, and hides and shows columns from the header menu, never the last", async () => {
    const { table, heads, keys } = await setup();
    const from = box(heads()[2]!);
    press(heads()[2]!, from.left + 10);
    drag(box(heads()[0]!).left + 5);
    await tick();
    expect(keys()).toEqual(["date", "message", "author"]);
    heads()[1]!.focus();
    await userEvent.keyboard("{Shift>}{F10}{/Shift}");
    await tick(80);
    const item = (text: string): HTMLElement =>
      table.shadowRoot!.querySelector<HTMLElement>(`camo-menu-item[text="${text}"]`)!;
    item("Hide column").click();
    await tick(80);
    expect(keys()).toEqual(["date", "author"]);
    expect(table.shadowRoot!.querySelectorAll("tbody td")).toHaveLength(2);
    table.columnState = { ...table.columnState, hidden: ["message", "author"] };
    await tick();
    heads()[0]!.dispatchEvent(
      new MouseEvent("contextmenu", {
        clientX: 40,
        clientY: 40,
        bubbles: true,
        composed: true,
        cancelable: true,
      }),
    );
    await tick(80);
    expect(item("Hide column").hasAttribute("disabled")).toBe(true);
    item("Message").click();
    await tick(80);
    expect(keys()).toEqual(["date", "message"]);
  });
});

describe.each(SKINS)("the command palette under %s", (skin) => {
  const setup = async () => {
    const root = await page(
      skin,
      `<button id="opener">open</button><camo-command-palette label="Find action"></camo-command-palette>`,
    );
    const palette = q<CamoCommandPalette>(root, "camo-command-palette");
    const ran: string[] = [];
    let answer: (query: string) => void = () => {};
    palette.sources = [
      {
        title: "Actions",
        items: ["Git: Log", "Git: Pull", "Toggle panel"].map((title) => ({
          id: title,
          title,
          onSelect: () => ran.push(title),
        })),
      },
      {
        title: "Files",
        search: (query) =>
          new Promise((resolve) => {
            answer = () =>
              resolve(query === "zzz" ? [] : [{ id: `f:${query}`, title: `${query}file.ts` }]);
          }),
      },
    ];
    q(root, "#opener").focus();
    palette.open = true;
    await settled(root);
    await tick();
    const all = (s: string): HTMLElement[] => [
      ...palette.shadowRoot!.querySelectorAll<HTMLElement>(s),
    ];
    const titles = (): string[] =>
      all('[role="option"]').map((o) => o.querySelector(".text")!.textContent!.trim());
    const active = (): string => all('[aria-selected="true"]')[0]!.dataset["id"]!;
    return { root, palette, all, titles, active, ran, answer: () => answer("") };
  };

  it("lists grouped results as a combobox over a listbox, with async groups loading", async () => {
    const { palette, all, titles, answer } = await setup();
    const input = inner<HTMLInputElement>(palette, "input");
    expect(palette.shadowRoot!.activeElement).toBe(input);
    expect(input.getAttribute("aria-activedescendant")).toBe("row-0");
    expect(all('[role="group"]').map((g) => g.getAttribute("aria-label"))).toEqual([
      "Actions",
      "Files",
    ]);
    expect(palette.shadowRoot!.textContent).toContain("Loading");
    answer();
    await tick();
    expect(titles()).toEqual(["Git: Log", "Git: Pull", "Toggle panel", "file.ts"]);
  });

  it("matches as you type, walks rows and groups, and runs after closing", async () => {
    const { root, palette, all, titles, active, ran, answer } = await setup();
    await userEvent.keyboard("gl");
    await tick();
    answer();
    await tick();
    expect(titles()).toEqual(["Git: Log", "Git: Pull", "Toggle panel", "glfile.ts"]);
    expect(
      [...all('[role="option"]')[0]!.querySelectorAll("mark")].map((m) => m.textContent),
    ).toEqual(["G", "L"]);
    await userEvent.keyboard("{Tab}");
    await tick();
    expect(active()).toBe("f:gl");
    await userEvent.keyboard("{Tab}{ArrowDown}");
    await tick();
    expect(active()).toBe("Git: Pull");
    await userEvent.keyboard("{Enter}");
    await tick(80);
    expect(palette.open).toBe(false);
    expect(ran).toEqual(["Git: Pull"]);
    expect(document.activeElement).toBe(q(root, "#opener"));
    palette.open = true;
    await tick(80);
    expect(titles()[0]).toBe("Git: Pull");
  });

  it("says when nothing is found, and Escape closes", async () => {
    const { palette, answer } = await setup();
    await userEvent.keyboard("zzz");
    await tick();
    answer();
    await tick();
    expect(inner(palette, '[role="status"]').textContent!.trim()).toBe("No results");
    await userEvent.keyboard("{Escape}");
    await tick(80);
    expect(palette.open).toBe(false);
  });
});

describe.each(SKINS)("the dock layout under %s", (skin) => {
  const setup = async (dir = "ltr") => {
    const win = (name: string, edge: string, extra = "") =>
      `<camo-tool-window name="${name}" heading="${name}" edge="${edge}" ${extra}><button id="in-${name}">${name}</button></camo-tool-window>`;
    const root = await page(
      skin,
      `<div style="inline-size:900px;block-size:500px"><camo-dock-layout>
        ${win("files", "left", "open")}${win("log", "left")}${win("details", "right")}${win("terminal", "bottom", "open")}${win("runs", "bottom")}
        <main><button id="main">editor</button></main></camo-dock-layout></div>`,
      dir,
    );
    const dock = q<CamoDockLayout>(root, "camo-dock-layout");
    await settled(root);
    await tick(80);
    const win_ = (name: string): HTMLElement => q(root, `camo-tool-window[name="${name}"]`);
    const stripe = (name: string): HTMLElement =>
      inner(dock, `.stripe button[data-window="${name}"]`);
    const visible = (): string[] =>
      ["files", "log", "details", "terminal", "runs"].filter(
        (n) => win_(n).getClientRects().length > 0,
      );
    return { root, dock, win: win_, stripe, visible };
  };

  it("shows and hides windows from the stripes, stacked on their edge, around the center", async () => {
    const { root, stripe, visible, win } = await setup();
    expect(visible()).toEqual(["files", "terminal"]);
    stripe("log").click();
    await tick();
    expect(visible()).toEqual(["files", "log", "terminal"]);
    expect(box(win("log")).y).toBeGreaterThan(box(win("files")).y);
    const main = box(q(root, "main"));
    expect(box(win("files")).right).toBeLessThanOrEqual(main.left);
    expect(box(win("terminal")).top).toBeGreaterThanOrEqual(main.bottom - 1);
    stripe("files").click();
    await tick();
    expect(stripe("files").getAttribute("aria-pressed")).toBe("false");
    expect(visible()).toEqual(["log", "terminal"]);
  });

  it("moves, maximizes, resizes and restores an arrangement from its snapshot", async () => {
    const { dock, win, visible } = await setup();
    const saved = dock.snapshot();
    const header = (name: string, label: string): HTMLElement =>
      inner(win(name), `[aria-label="${label}"], camo-menu-item[text="${label}"]`);
    header("files", "Move to right").click();
    await tick(80);
    expect(box(win("files")).x).toBeGreaterThan(450);
    header("files", "Maximize").click();
    await tick(80);
    expect(visible()).toEqual(["files"]);
    expect(box(win("files")).width).toBeGreaterThan(700);
    header("files", "Restore").click();
    await tick(80);
    const divider = inner(dock, '.divider[data-edge="right"]');
    const width = box(win("files")).width;
    divider.focus();
    await userEvent.keyboard("{ArrowLeft}");
    await tick();
    expect(box(win("files")).width).toBeGreaterThan(width);
    header("files", "Hide").click();
    await tick();
    expect(visible()).toEqual(["terminal"]);
    dock.apply(saved);
    await tick();
    expect(visible()).toEqual(["files", "terminal"]);
    expect(dock.snapshot()).toEqual(saved);
  });

  it("moves the line between windows stacked on one edge, from the keyboard and the pointer, and keeps it in the snapshot", async () => {
    const { dock, win, stripe } = await setup();
    expect(dock.querySelector('[data-stack="left"]')).toBeNull();
    stripe("log").click();
    await tick(80);
    const divider = inner(dock, '.divider[data-stack="left"]');
    expect(divider.getAttribute("aria-label")).toBe("Resize files and log");
    const files = box(win("files")).height;
    const log = box(win("log")).height;
    expect(Math.abs(files - log)).toBeLessThan(2);
    divider.focus();
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    await tick();
    expect(box(win("files")).height).toBeGreaterThan(files + 40);
    expect(box(win("files")).height + box(win("log")).height).toBeCloseTo(files + log, 0);
    // The pointer moves it too, and neither window shrinks below a header.
    const at = box(divider);
    const init = { bubbles: true, button: 0, pointerId: 1 };
    divider.dispatchEvent(
      new PointerEvent("pointerdown", { ...init, clientX: at.x + 2, clientY: at.y + 2 }),
    );
    window.dispatchEvent(
      new PointerEvent("pointermove", { ...init, clientX: at.x + 2, clientY: at.y - 2000 }),
    );
    window.dispatchEvent(new PointerEvent("pointerup", init));
    await tick();
    expect(box(win("files")).height).toBeGreaterThanOrEqual(47);
    expect(box(win("files")).height).toBeLessThan(files - 40);
    const saved = dock.snapshot();
    expect(Object.keys(saved.weights ?? {}).sort()).toEqual(["files", "log"]);
    dock.apply({ ...saved, weights: { files: 1, log: 3 } });
    await tick();
    expect(box(win("log")).height).toBeGreaterThan(box(win("files")).height * 2);
    // A snapshot saved before stacks had weights still loads, and shares equally.
    const { weights: _, ...old } = saved;
    void _;
    dock.apply(old);
    await tick();
    expect(Math.abs(box(win("files")).height - box(win("log")).height)).toBeLessThan(2);
  });

  it("shares a bottom stack by width and mirrors its keys in a right-to-left page", async () => {
    const { dock, win, stripe } = await setup("rtl");
    stripe("runs").click();
    await tick(80);
    const divider = inner(dock, '.divider[data-stack="bottom"]');
    expect(box(win("terminal")).x).toBeGreaterThan(box(win("runs")).x);
    const width = box(win("terminal")).width;
    divider.focus();
    await userEvent.keyboard("{ArrowLeft}");
    await tick();
    expect(box(win("terminal")).width).toBeGreaterThan(width);
  });

  it("focuses a window for the app's shortcut, returns to the center on Escape and mirrors", async () => {
    const { root, dock, win } = await setup("rtl");
    await dock.focusWindow("details");
    expect(document.activeElement).toBe(q(root, "#in-details"));
    expect(box(win("details")).x).toBeLessThan(box(win("files")).x);
    await userEvent.keyboard("{Escape}");
    expect(document.activeElement).toBe(q(root, "#main"));
  });
});

describe.each(SKINS)("the words a theme gives the desktop tools, under %s", (skin) => {
  const german = (root: HTMLElement): void =>
    applyTheme(q(root, "camo-provider"), {
      components: {
        speedSearch: { noMatches: "Nichts", oneMatch: "ein Treffer", matches: "{count} Treffer" },
        commandPalette: { label: "Befehle", placeholder: "Suchen", noResults: 'Nichts "gefunden"' },
        documentTabs: { modified: "geändert", pinned: "angeheftet" },
      },
    });

  it("speed search counts and says when nothing matches in the theme's words", async () => {
    const root = await page(
      skin,
      `<camo-data-table caption="People" speed-search style="block-size: 240px"></camo-data-table>`,
    );
    german(root);
    const table = q<CamoDataTable>(root, "camo-data-table");
    table.columns = [{ key: "name", header: "Name" }];
    table.rows = ["Ada", "Grace", "Linus", "Lina"].map((name) => ({ id: name, name }));
    await settled(root);
    table.shadowRoot!.querySelector<HTMLElement>("tbody tr")!.focus();
    const status = (): string =>
      inner(table, '[part="speed-search"]').textContent!.replace(/\s+/g, " ").trim();
    await userEvent.keyboard("lin");
    await tick(80);
    expect(status()).toBe("lin 2 Treffer");
    await userEvent.keyboard("u");
    await tick(80);
    expect(status()).toBe("linu ein Treffer");
    await userEvent.keyboard("x");
    await tick(80);
    expect(status()).toBe("linux Nichts");
  });

  it("the command palette takes its name, placeholder and empty note from the theme, and an attribute wins", async () => {
    const root = await page(skin, `<camo-command-palette></camo-command-palette>`);
    german(root);
    const palette = q<CamoCommandPalette>(root, "camo-command-palette");
    palette.sources = [
      { title: "Actions", items: [{ id: "a", title: "Git: Pull", onSelect: () => {} }] },
    ];
    palette.open = true;
    await tick(80);
    const input = inner(palette, "input");
    expect(inner(palette, "dialog").getAttribute("aria-label")).toBe("Befehle");
    expect(input.getAttribute("placeholder")).toBe("Suchen");
    palette.placeholder = "Find";
    await tick();
    expect(input.getAttribute("placeholder")).toBe("Find");
    await userEvent.keyboard("zzz");
    await tick(80);
    expect(inner(palette, '[role="status"]').textContent!.trim()).toBe('Nichts "gefunden"');
  });

  it("document tabs say modified and pinned in the theme's words, and fall back to English without one", async () => {
    const root = await page(
      skin,
      `<div style="inline-size:900px"><camo-document-tabs label="Files" value="a"></camo-document-tabs></div>`,
    );
    const tabs = q<CamoDocumentTabs>(root, "camo-document-tabs");
    tabs.documents = [
      { id: "a", title: "a.ts", modified: true },
      { id: "b", title: "b.ts" },
    ];
    tabs.pinned = ["b"];
    await settled(root);
    await tick(80);
    const label = (i: number): string | null =>
      tabs.shadowRoot!.querySelectorAll("camo-document-tab")[i]!.getAttribute("aria-label");
    expect([label(0), label(1)]).toEqual(["b.ts, pinned", "a.ts, modified"]);
    german(root);
    tabs.requestUpdate();
    await tick(80);
    expect([label(0), label(1)]).toEqual(["b.ts, angeheftet", "a.ts, geändert"]);
  });
});
