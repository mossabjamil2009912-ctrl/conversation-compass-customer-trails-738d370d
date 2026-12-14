import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { adminRenameSystem } from "@/lib/monitoring.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function StationNameEditor({ pw, id, name }: { pw: string; id: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(name);
  const save = useServerFn(adminRenameSystem);
  const qc = useQueryClient();
  const mutation = useMutation({
    mutationFn: () => save({ data: { pw, id, name: value.trim() } }),
    onSuccess: async () => {
      await Promise.all(
        ["admin-systems", "public-systems", "noc"].map((key) =>
          qc.invalidateQueries({ queryKey: [key] }),
        ),
      );
      setOpen(false);
    },
  });
  if (!open)
    return (
      <Button
        variant="outline"
        onClick={() => {
          setValue(name);
          mutation.reset();
          setOpen(true);
        }}
      >
        تغيير اسم المحطة
      </Button>
    );
  return (
    <form
      className="grid gap-3 rounded-lg border border-border p-3"
      onSubmit={(e) => {
        e.preventDefault();
        mutation.mutate();
      }}
    >
      <label className="grid gap-2">
        اسم المحطة
        <Input
          aria-label="اسم المحطة"
          value={value}
          maxLength={120}
          required
          onChange={(e) => setValue(e.target.value)}
        />
      </label>
      {mutation.isError && <p role="alert">{mutation.error.message}</p>}
      <div className="flex gap-2">
        <Button type="submit" disabled={!value.trim() || mutation.isPending}>
          {mutation.isPending ? "جارٍ الحفظ…" : "حفظ اسم المحطة"}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={mutation.isPending}
          onClick={() => setOpen(false)}
        >
          إلغاء
        </Button>
      </div>
    </form>
  );
}
