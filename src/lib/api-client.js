export async function apiFetch(path, options = {}) {
  const { body, headers, ...rest } = options;
  const isFormData =
    typeof FormData !== "undefined" && body instanceof FormData;

  const res = await fetch(path, {
    credentials: "include",
    headers: {
      ...(isFormData ? {} : { "Content-Type": "application/json" }),
      ...headers,
    },
    body:
      body && !isFormData && typeof body !== "string"
        ? JSON.stringify(body)
        : body,
    ...rest,
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      json?.error?.message ||
      json?.message ||
      `Permintaan gagal (${res.status})`;
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }

  return json?.data ?? json;
}

export async function uploadStorageFile(file, folder) {
  const formData = new FormData();
  formData.append("file", file);
  if (folder) formData.append("folder", folder);
  return apiFetch("/api/storage/upload", {
    method: "POST",
    body: formData,
  });
}

export function formatDateID(value) {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}
