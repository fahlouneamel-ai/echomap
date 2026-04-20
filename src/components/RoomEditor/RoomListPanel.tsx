import { useState } from "react";
import { Plus, Pencil, Trash2, Layers, Home, Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { FloorRoom, ViewMode } from "./types";

interface Props {
  rooms: FloorRoom[];
  activeRoomId: string | null;
  viewMode: ViewMode;
  onSelectRoom: (id: string) => void;
  onSetViewMode: (mode: ViewMode) => void;
  onAddRoom: () => void;
  onRenameRoom: (id: string, name: string) => void;
  onDeleteRoom: (id: string) => void;
}

export default function RoomListPanel({
  rooms, activeRoomId, viewMode, onSelectRoom, onSetViewMode, onAddRoom, onRenameRoom, onDeleteRoom,
}: Props) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");

  const startRename = (room: FloorRoom) => {
    setEditingId(room.id);
    setEditName(room.name);
  };

  const confirmRename = () => {
    if (editingId && editName.trim()) {
      onRenameRoom(editingId, editName.trim());
    }
    setEditingId(null);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-sm flex items-center gap-1.5">
          <Home className="w-3.5 h-3.5 text-accent" />
          Pièces
        </h3>
        <Button variant="ghost" size="sm" onClick={onAddRoom} className="h-6 w-6 p-0">
          <Plus className="w-3.5 h-3.5" />
        </Button>
      </div>

      {/* View mode toggle */}
      <div className="flex gap-1 p-0.5 bg-muted/50 rounded-lg">
        <button
          onClick={() => {
            if (rooms.length > 0 && !activeRoomId) onSelectRoom(rooms[0].id);
            onSetViewMode("single");
          }}
          className={`flex-1 text-[10px] py-1 px-2 rounded-md transition-all flex items-center justify-center gap-1 ${
            viewMode === "single" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Home className="w-3 h-3" />
          Pièce
        </button>
        <button
          onClick={() => onSetViewMode("floor")}
          className={`flex-1 text-[10px] py-1 px-2 rounded-md transition-all flex items-center justify-center gap-1 ${
            viewMode === "floor" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Layers className="w-3 h-3" />
          Étage
        </button>
      </div>

      {/* Room list */}
      <div className="space-y-1 max-h-[200px] overflow-y-auto">
        {rooms.map((room) => (
          <div
            key={room.id}
            className={`group flex items-center gap-1.5 px-2 py-1.5 rounded-lg cursor-pointer transition-all text-xs ${
              activeRoomId === room.id
                ? "bg-primary/15 border border-primary/30 text-foreground"
                : "hover:bg-muted/50 text-muted-foreground border border-transparent"
            }`}
            onClick={() => {
              onSelectRoom(room.id);
              if (viewMode === "floor") onSetViewMode("single");
            }}
          >
            {editingId === room.id ? (
              <div className="flex-1 flex items-center gap-1">
                <Input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") confirmRename(); if (e.key === "Escape") setEditingId(null); }}
                  className="h-5 text-[10px] flex-1"
                  autoFocus
                />
                <button onClick={confirmRename} className="p-0.5"><Check className="w-3 h-3 text-success" /></button>
                <button onClick={() => setEditingId(null)} className="p-0.5"><X className="w-3 h-3 text-muted-foreground" /></button>
              </div>
            ) : (
              <>
                <div
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    activeRoomId === room.id ? "bg-primary" : "bg-muted-foreground/40"
                  }`}
                />
                <span className="flex-1 truncate">{room.name}</span>
                <span className="text-[9px] text-muted-foreground">
                  {Object.keys(room.measurements).length > 0 && `${Object.keys(room.measurements).length} pts`}
                </span>
                <div className="hidden group-hover:flex items-center gap-0.5">
                  <button
                    onClick={(e) => { e.stopPropagation(); startRename(room); }}
                    className="p-0.5 hover:bg-muted rounded"
                  >
                    <Pencil className="w-2.5 h-2.5" />
                  </button>
                  {rooms.length > 1 && (
                    <button
                      onClick={(e) => { e.stopPropagation(); onDeleteRoom(room.id); }}
                      className="p-0.5 hover:bg-destructive/20 rounded"
                    >
                      <Trash2 className="w-2.5 h-2.5 text-destructive" />
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        ))}
      </div>

      {rooms.length === 0 && (
        <p className="text-[10px] text-muted-foreground text-center py-2">
          Aucune pièce. Cliquez + pour ajouter.
        </p>
      )}
    </div>
  );
}
