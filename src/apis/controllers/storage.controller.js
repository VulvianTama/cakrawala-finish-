import {
  BucketOpenURL,
  DeleteFile,
  FileExists,
  ListFiles,
  SignedURL,
  UploadFile,
} from "../../lib/s3.js";

const ALLOWED_FOLDERS = [
  "attendances",
  "absences",
  "acceptance",
  "template_letters",
  "request_letters",
  "signatures",
];
const STUDENT_READ_PREFIXES = [
  "attendances/",
  "absences/",
  "acceptance/",
  "request_letters/",
];
const MAX_UPLOAD_BYTES = 35 * 1024 * 1024;

export async function uploadStorageFile(c) {
  try {
    const user = c.get("user");
    const body = await c.req.parseBody();
    const file = body.file;

    if (!file) {
      return c.json(
        {
          error: {
            status: 400,
            message: "File is required in 'file' field",
          },
        },
        400,
      );
    }

    let buffer;
    let originalName = "upload.bin";
    let ext = ".bin";

    if (file && typeof file.arrayBuffer === "function") {
      const ab = await file.arrayBuffer();
      buffer = Buffer.from(ab);
      if (file.name) {
        originalName = file.name;
        const dotIndex = originalName.lastIndexOf(".");
        if (dotIndex !== -1) {
          ext = originalName.slice(dotIndex);
        }
      }
    } else if (Buffer.isBuffer(file)) {
      buffer = file;
    } else {
      return c.json(
        {
          error: {
            status: 400,
            message: "Invalid file payload",
          },
        },
        400,
      );
    }

    if (buffer.length > MAX_UPLOAD_BYTES) {
      return c.json(
        {
          error: {
            status: 413,
            message: "File exceeds maximum size of 35 MB",
          },
        },
        413,
      );
    }

    const folder =
      body.folder ||
      (user?.role === "teacher" ? "template_letters" : "attendances");
    if (!ALLOWED_FOLDERS.includes(folder)) {
      return c.json(
        {
          error: {
            status: 400,
            message: `Unsupported upload folder '${folder}'. Allowed: ${ALLOWED_FOLDERS.join(", ")}`,
          },
        },
        400,
      );
    }
    if (folder === "template_letters" && ext.toLowerCase() !== ".docx") {
      return c.json(
        {
          error: {
            status: 400,
            message: "Letter templates must be .docx files",
          },
        },
        400,
      );
    }
    if (folder === "signatures" && ext.toLowerCase() !== ".png") {
      return c.json(
        {
          error: {
            status: 400,
            message: "Signature uploads must be .png files",
          },
        },
        400,
      );
    }

    const key = `${folder}/${crypto.randomUUID()}${ext}`;

    const uploadRes = await UploadFile(buffer, key, {
      ext,
      original_name: originalName,
    });

    if (uploadRes.error) {
      return c.json(
        {
          error: {
            status: 500,
            message: uploadRes.error,
          },
        },
        500,
      );
    }

    const publicUrl = BucketOpenURL(key);
    const signedUrl = await SignedURL(key);

    return c.json(
      {
        data: {
          key,
          original_name: originalName,
          size_bytes: buffer.length,
          public_url: publicUrl,
          signed_url: signedUrl,
        },
      },
      201,
    );
  } catch (err) {
    console.error("uploadStorageFile error:", err);
    return c.json(
      {
        error: {
          status: 500,
          message: err.message || "Internal server error",
        },
      },
      500,
    );
  }
}

export async function listStorageFiles(c) {
  try {
    const user = c.get("user");
    if (user?.role !== "teacher") {
      return c.json(
        {
          error: {
            status: 403,
            message: "Forbidden: Only teachers can list storage files",
          },
        },
        403,
      );
    }

    const query = c.req.query();
    const token = query.token || undefined;
    const res = await ListFiles(token);

    if (res.error) {
      return c.json(
        {
          error: {
            status: 500,
            message: res.error,
          },
        },
        500,
      );
    }

    return c.json({
      list: res.list || [],
      id_next: res.next_token || null,
      is_next: res.is_next,
    });
  } catch (err) {
    console.error("listStorageFiles error:", err);
    return c.json(
      {
        error: {
          status: 500,
          message: err.message || "Internal server error",
        },
      },
      500,
    );
  }
}

export async function getStorageFile(c) {
  try {
    const key = c.req.param("key") || c.req.query("key");
    if (!key) {
      return c.json(
        {
          error: {
            status: 400,
            message: "File key is required",
          },
        },
        400,
      );
    }

    const user = c.get("user");
    if (
      user?.role === "student" &&
      !STUDENT_READ_PREFIXES.some((prefix) => key.startsWith(prefix))
    ) {
      return c.json(
        {
          error: {
            status: 403,
            message: "Forbidden: Students cannot access this file",
          },
        },
        403,
      );
    }

    const exists = await FileExists(key);
    if (!exists) {
      return c.json(
        {
          error: {
            status: 404,
            message: "File not found in storage",
          },
        },
        404,
      );
    }

    const signedUrl = await SignedURL(key);
    const publicUrl = BucketOpenURL(key);

    return c.json({
      data: {
        key,
        signed_url: signedUrl,
        public_url: publicUrl,
      },
    });
  } catch (err) {
    console.error("getStorageFile error:", err);
    return c.json(
      {
        error: {
          status: 500,
          message: err.message || "Internal server error",
        },
      },
      500,
    );
  }
}

export async function deleteStorageFile(c) {
  try {
    const user = c.get("user");
    if (user?.role !== "teacher") {
      return c.json(
        {
          error: {
            status: 403,
            message: "Forbidden: Only teachers can delete storage files",
          },
        },
        403,
      );
    }

    const key = c.req.param("key") || c.req.query("key");
    if (!key) {
      return c.json(
        {
          error: {
            status: 400,
            message: "File key is required",
          },
        },
        400,
      );
    }

    const exists = await FileExists(key);
    if (!exists) {
      return c.json(
        {
          error: {
            status: 404,
            message: "File not found",
          },
        },
        404,
      );
    }

    await DeleteFile(key);

    return c.json({
      data: {
        success: true,
        message: "File deleted successfully",
      },
    });
  } catch (err) {
    console.error("deleteStorageFile error:", err);
    return c.json(
      {
        error: {
          status: 500,
          message: err.message || "Internal server error",
        },
      },
      500,
    );
  }
}
