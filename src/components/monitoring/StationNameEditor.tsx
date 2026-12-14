import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { adminRenameSystem } from "@/lib/monitoring.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function StationNameEditor({ pw, id, name }: { pw: string; id: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(name);
  const [password, setPassword] = useState("");
  const [saved, setSaved] = useState(false);
  const save = useServerFn(adminRenameSystem);
  const qc = useQueryClient();
  const mutation = useMutation({
    mutationFn: () => save({ data: { pw: pw || password, id, name: value.trim() } }),
    onSuccess: async () => {
      await Promise.all(
        ["admin-systems", "public-systems", "noc"].map((key) =>
          qc.invalidateQueries({ queryKey: [key] }),
        ),
      );
      setOpen(false);
      setPassword("");
      setSaved(true);
    },
  });
  if (!open)
    return (
      <div className="grid gap-2">
        {saved && <p role="status">تم حفظ اسم المحطة</p>}
        <Button
          variant="outline"
          onClick={() => {
            setValue(name);
            mutation.reset();
            setSaved(false);
            setOpen(true);
          }}
        >
          تغيير اسم المحطة
        </Button>
      </div>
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
      {!pw && (
        <label className="grid gap-2">
          كلمة مرور المسؤول
          <Input
            aria-label="كلمة مرور المسؤول"
            type="password"
            autoComplete="current-password"
            value={password}
            maxLength={200}
            required
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
      )}
      {mutation.isError && <p role="alert">{mutation.error.message}</p>}
      <div className="flex gap-2">
        <Button type="submit" disabled={!value.trim() || (!pw && !password) || mutation.isPending}>
          {mutation.isPending ? "جارٍ الحفظ…" : "حفظ اسم المحطة"}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={mutation.isPending}
          onClick={() => {
            setPassword("");
            setOpen(false);
          }}
        >
          إلغاء
        </Button>
      </div>
    </form>
  );
}
