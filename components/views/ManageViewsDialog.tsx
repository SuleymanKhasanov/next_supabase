"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import type { SavedView } from "@/lib/grid/types";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  views: SavedView[];
  onRename: (id: string, name: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onSetDefault: (id: string, value: boolean) => Promise<void>;
};

export function ManageViewsDialog({
  open,
  onOpenChange,
  views,
  onRename,
  onDelete,
  onSetDefault,
}: Props) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const startEdit = (v: SavedView) => {
    setEditingId(v.id);
    setDraftName(v.name);
  };

  const commitEdit = async (id: string) => {
    if (!draftName.trim()) {
      setEditingId(null);
      return;
    }
    setBusyId(id);
    try {
      await onRename(id, draftName.trim());
      setEditingId(null);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this view? This cannot be undone.")) return;
    setBusyId(id);
    try {
      await onDelete(id);
    } finally {
      setBusyId(null);
    }
  };

  const handleDefault = async (id: string, value: boolean) => {
    setBusyId(id);
    try {
      await onSetDefault(id, value);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Manage views</DialogTitle>
          <DialogDescription>Rename, delete, or set a default view.</DialogDescription>
        </DialogHeader>
        <div className="max-h-[60vh] overflow-y-auto divide-y">
          {views.length === 0 && (
            <p className="text-sm text-muted-foreground py-6 text-center">No views yet.</p>
          )}
          {views.map((v) => {
            const isEditing = editingId === v.id;
            const isBusy = busyId === v.id;
            return (
              <div key={v.id} className="py-2 flex items-center gap-2">
                {isEditing ? (
                  <Input
                    autoFocus
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") commitEdit(v.id);
                      if (e.key === "Escape") setEditingId(null);
                    }}
                    onBlur={() => commitEdit(v.id)}
                    disabled={isBusy}
                  />
                ) : (
                  <button
                    className="flex-1 text-left text-sm"
                    onClick={() => startEdit(v)}
                    disabled={isBusy}
                  >
                    {v.name}
                    {v.is_default && <Badge className="ml-2" variant="secondary">default</Badge>}
                  </button>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => handleDefault(v.id, !v.is_default)}
                  disabled={isBusy}
                >
                  {v.is_default ? "Unset default" : "Set default"}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-destructive"
                  onClick={() => handleDelete(v.id)}
                  disabled={isBusy}
                >
                  Delete
                </Button>
              </div>
            );
          })}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
