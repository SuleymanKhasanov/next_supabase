"use client";

import { useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { SaveAsDialog } from "./SaveAsDialog";
import { ManageViewsDialog } from "./ManageViewsDialog";
import type { CanonicalGridState, SavedView } from "@/lib/grid/types";
import type { TableKey } from "@/lib/db/types";
import { createView, deleteView, listViews, updateView } from "@/lib/views/client";

type Props = {
  tableKey: TableKey;
  views: SavedView[];
  activeView: SavedView | null;
  dirty: boolean;
  onSelect: (viewId: string | null) => void;
  onReset: () => void;
  getCurrentState: () => CanonicalGridState | null;
  onViewsChanged: (next: SavedView[], nextActiveId?: string | null) => void;
};

export function ViewSelector({
  tableKey,
  views,
  activeView,
  dirty,
  onSelect,
  onReset,
  getCurrentState,
  onViewsChanged,
}: Props) {
  const [saveAsOpen, setSaveAsOpen] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const refresh = async (nextActiveId?: string | null) => {
    const next = await listViews(tableKey);
    onViewsChanged(next, nextActiveId);
  };

  const handleSave = async () => {
    if (!activeView) {
      toast.error("Select a saved view to overwrite, or use Save As.");
      return;
    }
    const state = getCurrentState();
    if (!state) return;
    setBusy(true);
    try {
      await updateView(activeView.id, { state });
      toast.success(`Saved "${activeView.name}"`);
      await refresh(activeView.id);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveAs = async (name: string, setDefault: boolean) => {
    const state = getCurrentState();
    if (!state) throw new Error("Grid not ready");
    const created = await createView({ table_key: tableKey, name, state, is_default: setDefault });
    toast.success(`Created "${created.name}"`);
    await refresh(created.id);
  };

  const handleRename = async (id: string, name: string) => {
    try {
      await updateView(id, { name });
      toast.success("Renamed");
      await refresh(activeView?.id ?? null);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteView(id);
      toast.success("Deleted");
      await refresh(activeView?.id === id ? null : activeView?.id ?? null);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const handleSetDefault = async (id: string, value: boolean) => {
    try {
      await updateView(id, { is_default: value });
      toast.success(value ? "Set as default" : "Default cleared");
      await refresh(activeView?.id ?? null);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <div className="flex items-center gap-2">
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button variant="outline" size="sm" className="min-w-44 justify-between">
              <span className="truncate">
                {activeView ? activeView.name : "Default view"}
                {dirty && " *"}
              </span>
              <ChevronDown className="size-3 opacity-60" />
            </Button>
          }
        />
        <DropdownMenuContent align="end" className="w-64">
          <DropdownMenuGroup>
            <DropdownMenuLabel>Saved views</DropdownMenuLabel>
            <DropdownMenuItem
              onClick={() => {
                onReset();
              }}
            >
              <span className="flex-1">Default (no saved view)</span>
              {!activeView && <Check className="size-4" />}
            </DropdownMenuItem>
            {views.length === 0 && (
              <div className="px-2 py-1.5 text-xs text-muted-foreground">No saved views yet.</div>
            )}
            {views.map((v) => (
              <DropdownMenuItem
                key={v.id}
                onClick={() => onSelect(v.id)}
                className="flex items-center"
              >
                <span className="flex-1 truncate">
                  {v.name}
                  {v.is_default && <span className="ml-2 text-xs text-muted-foreground">(default)</span>}
                </span>
                {activeView?.id === v.id && <Check className="size-4" />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem disabled={!dirty || !activeView || busy} onClick={handleSave}>
            Save
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setSaveAsOpen(true)}>Save as new view…</DropdownMenuItem>
          <DropdownMenuItem onClick={onReset}>Reset to default</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => setManageOpen(true)}>Manage views…</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <SaveAsDialog open={saveAsOpen} onOpenChange={setSaveAsOpen} onSubmit={handleSaveAs} />
      <ManageViewsDialog
        open={manageOpen}
        onOpenChange={setManageOpen}
        views={views}
        onRename={handleRename}
        onDelete={handleDelete}
        onSetDefault={handleSetDefault}
      />
    </div>
  );
}
