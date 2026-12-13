"use client";

import type { UploadRequestOption } from "rc-upload/lib/interface";
import { ApiError, apiPost } from "@/lib/api-client";
import { IMAGE_EXT_MAP } from "@/lib/products/status";

/**
 * COS 直传三步：签发预签名 URL → PUT 文件 → 保存元数据
 * 返回 false 表示失败（用于批量上传时继续其余文件并汇总）。
 */
export async function uploadProductImage(
  productId: string,
  file: File,
): Promise<boolean> {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  const contentType = IMAGE_EXT_MAP[ext] ?? file.type;
  if (!IMAGE_EXT_MAP[ext]) throw new ApiError(40001, "仅支持 JPEG/PNG/WebP");

  const { objectKey, uploadUrl } = await apiPost<{ objectKey: string; uploadUrl: string }>(
    `/api/v1/products/${productId}/images/upload-url`,
    { fileName: file.name, contentType },
  );
  const put = await fetch(uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": contentType },
    body: file,
  });
  if (!put.ok) throw new ApiError(50001, `COS 直传失败（${put.status}）`);
  await apiPost(`/api/v1/products/${productId}/images`, { objectKey });
  return true;
}

/** antd Upload customRequest 适配（单文件场景，商品详情页用） */
export async function uploadViaCustomRequest(options: UploadRequestOption): Promise<void> {
  const { file, onSuccess, onError } = options;
  const productId = (options as { data?: { productId?: string } }).data?.productId;
  if (!productId) {
    onError?.(new Error("缺少 productId"));
    return;
  }
  try {
    await uploadProductImage(productId, file as File);
    onSuccess?.({});
  } catch (e) {
    onError?.(e as Error);
    throw e;
  }
}
