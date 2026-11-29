import { CamoTextField } from "./components/text-field.ts";
import { CamoSearchField } from "./components/search-field.ts";
import { CamoCheckbox } from "./components/checkbox.ts";
import { CamoSwitch } from "./components/switch.ts";
import { CamoRadio } from "./components/radio.ts";
import { CamoRadioGroup } from "./components/radio-group.ts";
import { CamoSegment, CamoSegmentedControl } from "./components/segmented-control.ts";
import { CamoSlider } from "./components/slider.ts";
import { CamoStepper } from "./components/stepper.ts";
import { CamoCalendar } from "./components/calendar.ts";
import { CamoDatePicker } from "./components/date-picker.ts";
import { CamoTimePicker } from "./components/time-picker.ts";
import { CamoForm } from "./components/form.ts";
import { CamoFieldAction } from "./components/field-action.ts";
import { CamoCard } from "./components/card.ts";
import { CamoListItem } from "./components/list-item.ts";
import { CamoListSection } from "./components/list-section.ts";
import { CamoAccordion, CamoAccordionGroup } from "./components/accordion.ts";
import { CamoSkeleton } from "./components/skeleton.ts";
import { CamoPagedList } from "./components/paged-list.ts";
import { CamoBottomSheet } from "./components/bottom-sheet.ts";
import {
  CamoMenu,
  CamoMenuItem,
  CamoMenuDivider,
  CamoMenuGroup,
  CamoMenuSubmenu,
} from "./components/menu.ts";
import { CamoPane, CamoSplitPane } from "./components/split-pane.ts";
import { CamoScrollbar } from "./components/scrollbar.ts";
import { CamoContextMenuArea } from "./components/context-menu-area.ts";
import { CamoAdaptiveNavigation } from "./components/adaptive-navigation.ts";
import { CamoHighlightedText } from "./components/highlighted-text.ts";
import { CamoDocumentTab, CamoDocumentTabs } from "./components/document-tabs.ts";
import { CamoCommandPalette } from "./components/command-palette.ts";
import { CamoDockLayout, CamoToolWindow } from "./components/dock-layout.ts";
import { CamoTooltip } from "./components/tooltip.ts";
import { CamoTopBar } from "./components/top-bar.ts";
import { CamoSelect, CamoOption } from "./components/select.ts";
import { CamoProgressBar, CamoProgressCircle } from "./components/progress.ts";
import { CamoSnackbar } from "./components/snackbar.ts";
import { CamoBanner } from "./components/banner.ts";
import { CamoChip, CamoChipGroup } from "./components/chip.ts";
import { CamoBadge, CamoBadgedBox } from "./components/badge.ts";
import { CamoAvatar, CamoAvatarGroup } from "./components/avatar.ts";
import { CamoFab } from "./components/fab.ts";
import { CamoTab, CamoTabs } from "./components/tabs.ts";
import {
  CamoModalDrawer,
  CamoNavItem,
  CamoNavSection,
  CamoNavigationBar,
  CamoNavigationDrawer,
  CamoNavigationRail,
} from "./components/navigation.ts";
import { CamoGroupButton, CamoButtonGroup, CamoSplitButton } from "./components/button-group.ts";
import { CamoPopover } from "./components/popover.ts";
import { CamoSideSheet, CamoModalSideSheet } from "./components/side-sheet.ts";
import { CamoToolbar } from "./components/toolbar.ts";
import { CamoImage } from "./components/image.ts";
import { CamoRating } from "./components/rating.ts";
import { CamoCarousel } from "./components/carousel.ts";
import { CamoFileUploader } from "./components/file-uploader.ts";
import { CamoDataTable } from "./components/data-table.ts";
import { CamoTree } from "./components/tree.ts";
import { CamoPagination } from "./components/pagination.ts";
import { CamoBreadcrumb, CamoBreadcrumbItem } from "./components/breadcrumb.ts";
import { CamoStep, CamoProgressSteps } from "./components/progress-steps.ts";
import { CamoButton } from "./components/button.ts";
import { CamoDivider } from "./components/divider.ts";
import { CamoIcon } from "./components/icon.ts";
import { CamoIconButton } from "./components/icon-button.ts";
import { CamoSurface } from "./components/surface.ts";
import { CamoText } from "./components/text.ts";
import { CamoDialog } from "./components/dialog.ts";
import { defineElement } from "./define-element.ts";
import { CamoProvider } from "./provider/camo-provider.ts";

// The element-defining entry: importing "@srctool/camouflage-core/define" registers every element once. A group is
// defined before its items, so each item finds its group as it upgrades.
defineElement("camo-provider", CamoProvider);
defineElement("camo-button", CamoButton);
defineElement("camo-dialog", CamoDialog);
defineElement("camo-text", CamoText);
defineElement("camo-icon", CamoIcon);
defineElement("camo-surface", CamoSurface);
defineElement("camo-divider", CamoDivider);
defineElement("camo-icon-button", CamoIconButton);
defineElement("camo-text-field", CamoTextField);
defineElement("camo-search-field", CamoSearchField);
defineElement("camo-checkbox", CamoCheckbox);
defineElement("camo-switch", CamoSwitch);
defineElement("camo-radio-group", CamoRadioGroup);
defineElement("camo-radio", CamoRadio);
defineElement("camo-segmented-control", CamoSegmentedControl);
defineElement("camo-segment", CamoSegment);
defineElement("camo-slider", CamoSlider);
defineElement("camo-stepper", CamoStepper);
defineElement("camo-calendar", CamoCalendar);
defineElement("camo-date-picker", CamoDatePicker);
defineElement("camo-time-picker", CamoTimePicker);
defineElement("camo-form", CamoForm);
defineElement("camo-field-action", CamoFieldAction);
defineElement("camo-card", CamoCard);
defineElement("camo-list-item", CamoListItem);
defineElement("camo-list-section", CamoListSection);
defineElement("camo-accordion", CamoAccordion);
defineElement("camo-accordion-group", CamoAccordionGroup);
defineElement("camo-skeleton", CamoSkeleton);
defineElement("camo-paged-list", CamoPagedList);
defineElement("camo-bottom-sheet", CamoBottomSheet);
defineElement("camo-menu", CamoMenu);
defineElement("camo-menu-item", CamoMenuItem);
defineElement("camo-menu-divider", CamoMenuDivider);
defineElement("camo-menu-group", CamoMenuGroup);
defineElement("camo-menu-submenu", CamoMenuSubmenu);
defineElement("camo-context-menu-area", CamoContextMenuArea);
defineElement("camo-split-pane", CamoSplitPane);
defineElement("camo-pane", CamoPane);
defineElement("camo-scrollbar", CamoScrollbar);
defineElement("camo-highlighted-text", CamoHighlightedText);
defineElement("camo-document-tabs", CamoDocumentTabs);
defineElement("camo-document-tab", CamoDocumentTab);
defineElement("camo-command-palette", CamoCommandPalette);
defineElement("camo-dock-layout", CamoDockLayout);
defineElement("camo-tool-window", CamoToolWindow);
defineElement("camo-tooltip", CamoTooltip);
defineElement("camo-top-bar", CamoTopBar);
defineElement("camo-select", CamoSelect);
defineElement("camo-option", CamoOption);
defineElement("camo-progress-bar", CamoProgressBar);
defineElement("camo-progress-circle", CamoProgressCircle);
defineElement("camo-snackbar", CamoSnackbar);
defineElement("camo-banner", CamoBanner);
defineElement("camo-chip-group", CamoChipGroup);
defineElement("camo-chip", CamoChip);
defineElement("camo-badge", CamoBadge);
defineElement("camo-badged-box", CamoBadgedBox);
defineElement("camo-avatar", CamoAvatar);
defineElement("camo-avatar-group", CamoAvatarGroup);
defineElement("camo-fab", CamoFab);
defineElement("camo-tabs", CamoTabs);
defineElement("camo-tab", CamoTab);
defineElement("camo-navigation-bar", CamoNavigationBar);
defineElement("camo-navigation-rail", CamoNavigationRail);
defineElement("camo-navigation-drawer", CamoNavigationDrawer);
defineElement("camo-modal-drawer", CamoModalDrawer);
defineElement("camo-adaptive-navigation", CamoAdaptiveNavigation);
defineElement("camo-nav-item", CamoNavItem);
defineElement("camo-nav-section", CamoNavSection);
defineElement("camo-button-group", CamoButtonGroup);
defineElement("camo-group-button", CamoGroupButton);
defineElement("camo-split-button", CamoSplitButton);
defineElement("camo-popover", CamoPopover);
defineElement("camo-side-sheet", CamoSideSheet);
defineElement("camo-modal-side-sheet", CamoModalSideSheet);
defineElement("camo-toolbar", CamoToolbar);
defineElement("camo-image", CamoImage);
defineElement("camo-rating", CamoRating);
defineElement("camo-carousel", CamoCarousel);
defineElement("camo-file-uploader", CamoFileUploader);
defineElement("camo-data-table", CamoDataTable);
defineElement("camo-tree", CamoTree);
defineElement("camo-pagination", CamoPagination);
defineElement("camo-breadcrumb", CamoBreadcrumb);
defineElement("camo-breadcrumb-item", CamoBreadcrumbItem);
defineElement("camo-progress-steps", CamoProgressSteps);
defineElement("camo-step", CamoStep);
