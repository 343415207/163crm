"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  App,
  Button,
  Card,
  Descriptions,
  Image,
  Popconfirm,
  Select,
  Space,
  Spin,
  Tag,
  Upload,
  Typography,
} from "antd";
import {
  ArrowLeftOutlined,
  StarFilled,
  UploadOutlined,
  LeftOutlined,
  RightOutlined,
  DeleteOutlined,
} from "@ant-design/icons";
import type { UploadRequestOption } from "rc-upload/lib/interface";
import { apiDelete, apiGet, apiPatch, apiPost, ApiError } from "@/lib/api-client";
import {
  PRODUCT_STATUSES,
  PRODUCT_STATUS_LABELS,
  IMAGE_EXT_MAP,
  canTransitionProduct,
  isValidProductStatus,
  type ProductStatus,
} from "@/lib/products/status";
import { ProductStatusTag } from "@/lib/ui/status-tags";

interface ImageRow {
  id: string;
  url: string | null;
  sortOrder: number;
  isCover: boolean;
  originalName: string | null;
}

interface ProductDetail {
  id: string;
  name: string;
  game: string;
  server: string | null;
  school: string | null;
  level: number | null;
  characterName: string | null;
  accountNo: string | null;
  status: string;
  sellingPrice: string | null;
  dealPrice: string | null;
  remark: string | null;
  sellerCustomer: { id: string; name: string } | null;
  sourceLead: { id: string; title: string } | null;
  images: ImageRow[];
  updatedAt: string;
}

export default function ProductDetailPage() {
  const params = useParams<{ id: string }>();
  const { message } = App.useApp();
  const [data, setData] = useState<ProductDetail | null>(null);
  const [uploading, setUploading] = useState(false);

  const load = useCallback(async () => {
    setData(await apiGet<ProductDetail>(`/api/v1/products/${params.id}`));
  }, [params.id]);

  useEffect(() => {
    load();
  }, [load]);

  if (!data) {
    return (
      <div style={{ textAlign: "center", padding: 80 }}>
        <Spin />
      </div>
    );
  }

  const images = [...data.images].sort((a, b) => a.sortOrder - b.sortOrder);
  const nextStatuses = PRODUCT_STATUSES.filter(
    (s) =>
      s !== data.status &&
      isValidProductStatus(data.status) &&
      canTransitionProduct(data.status as ProductStatus, s),
  );

  async function changeStatus(status: string) {
    try {
      await apiPost(`/api/v1/products/${params.id}/status`, { status });
      message.success(`已流转至「${PRODUCT_STATUS_LABELS[status as ProductStatus]}」`);
      load();
    } catch (e) {
      message.error(e instanceof ApiError ? e.message : "流转失败");
    }
  }

  /** COS 直传三步：签发预签名 → PUT 文件 → 保存元数据 */
  async function customUpload(options: UploadRequestOption) {
    const { file, onSuccess, onError } = options;
    const f = file as File;
    const ext = f.name.split(".").pop()?.toLowerCase() ?? "";
    const contentType = IMAGE_EXT_MAP[ext] ?? f.type;
    try {
      setUploading(true);
      if (!IMAGE_EXT_MAP[ext]) throw new ApiError(40001, "仅支持 JPEG/PNG/WebP");
      const { objectKey, uploadUrl } = await apiPost<{ objectKey: string; uploadUrl: string }>(
        `/api/v1/products/${params.id}/images/upload-url`,
        { fileName: f.name, contentType },
      );
      const put = await fetch(uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": contentType },
        body: f,
      });
      if (!put.ok) throw new ApiError(50001, `COS 直传失败（${put.status}）`);
      await apiPost(`/api/v1/products/${params.id}/images`, { objectKey });
      onSuccess?.({});
      message.success("图片已上传");
      load();
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : "上传失败";
      message.error(msg);
      onError?.(e as Error);
    } finally {
      setUploading(false);
    }
  }

  async function move(index: number, dir: -1 | 1) {
    const target = images[index + dir];
    if (!target) return;
    const next = [...images];
    [next[index], next[index + dir]] = [next[index + dir], next[index]];
    await apiPatch(`/api/v1/products/${params.id}/images/order`, {
      imageIds: next.map((i) => i.id),
    });
    load();
  }

  return (
    <div>
      <Space style={{ marginBottom: 12 }} wrap>
        <Link href="/products">
          <Button icon={<ArrowLeftOutlined />}>返回</Button>
        </Link>
        <Typography.Title level={4} style={{ margin: 0 }} className="font-display">
          {data.name}
        </Typography.Title>
        <ProductStatusTag status={data.status} labels={PRODUCT_STATUS_LABELS} />
        {nextStatuses.length > 0 && (
          <Select
            placeholder="流转状态…"
            style={{ width: 140 }}
            value={null}
            onChange={changeStatus}
            options={nextStatuses.map((s) => ({ value: s, label: PRODUCT_STATUS_LABELS[s] }))}
          />
        )}
      </Space>

      <Card title="账号资料" size="small" style={{ marginBottom: 16 }}>
        <Descriptions column={{ xs: 1, sm: 2, md: 4 }} size="small">
          <Descriptions.Item label="游戏">{data.game}</Descriptions.Item>
          <Descriptions.Item label="服务器">{data.server ?? "—"}</Descriptions.Item>
          <Descriptions.Item label="门派">{data.school ?? "—"}</Descriptions.Item>
          <Descriptions.Item label="等级">{data.level ?? "—"}</Descriptions.Item>
          <Descriptions.Item label="角色名称">{data.characterName ?? "—"}</Descriptions.Item>
          <Descriptions.Item label="账号编号">{data.accountNo ?? "—"}</Descriptions.Item>
          <Descriptions.Item label="期望售价">
            {data.sellingPrice ? <Tag color="gold">¥{data.sellingPrice}</Tag> : "—"}
          </Descriptions.Item>
          <Descriptions.Item label="成交价">
            {data.dealPrice ? <Tag color="red">¥{data.dealPrice}</Tag> : "—"}
          </Descriptions.Item>
          <Descriptions.Item label="卖家客户">
            {data.sellerCustomer ? (
              <Link href={`/customers/${data.sellerCustomer.id}`}>{data.sellerCustomer.name}</Link>
            ) : (
              "—"
            )}
          </Descriptions.Item>
          <Descriptions.Item label="来源线索">
            {data.sourceLead ? (
              <Link href={`/leads/${data.sourceLead.id}`}>{data.sourceLead.title}</Link>
            ) : (
              "—"
            )}
          </Descriptions.Item>
          <Descriptions.Item label="备注" span={2}>
            {data.remark ?? "—"}
          </Descriptions.Item>
        </Descriptions>
      </Card>

      <Card
        title={`图片资料（${images.length}）`}
        size="small"
        extra={
          <Upload
            accept=".jpg,.jpeg,.png,.webp"
            showUploadList={false}
            customRequest={customUpload}
            multiple
          >
            <Button type="primary" icon={<UploadOutlined />} loading={uploading}>
              上传图片（≤10MiB）
            </Button>
          </Upload>
        }
      >
        {images.length === 0 ? (
          <Typography.Text type="secondary">
            暂无图片，上传装备、宝宝、修炼截图补充资料
          </Typography.Text>
        ) : (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 16 }}>
            {images.map((img, idx) => (
              <div key={img.id} style={{ width: 168 }}>
                <div style={{ position: "relative" }}>
                  <Image
                    src={img.url ?? undefined}
                    alt={img.originalName ?? data.name}
                    width={168}
                    height={126}
                    style={{ objectFit: "cover", borderRadius: 4, background: "#F0E8D5" }}
                    fallback="data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTY4IiBoZWlnaHQ9IjEyNiIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMTY4IiBoZWlnaHQ9IjEyNiIgZmlsbD0iI0YwRThENSIvPjx0ZXh0IHg9IjUwJSIgeT0iNTAlIiBmb250LXNpemU9IjEyIiBmaWxsPSIjQjBBNDg4IiB0ZXh0LWFuY2hvcj0ibWlkZGxlIiBkeT0iLjNlbSI+55m76K6w5pyN5YqhPC90ZXh0Pjwvc3ZnPg=="
                  />
                  {img.isCover && (
                    <Tag
                      color="gold"
                      icon={<StarFilled />}
                      style={{ position: "absolute", top: 6, left: 6, margin: 0 }}
                    >
                      封面
                    </Tag>
                  )}
                </div>
                <Space style={{ marginTop: 6 }}>
                  <Button size="small" icon={<LeftOutlined />} disabled={idx === 0} onClick={() => move(idx, -1)} />
                  <Button
                    size="small"
                    icon={<RightOutlined />}
                    disabled={idx === images.length - 1}
                    onClick={() => move(idx, 1)}
                  />
                  {!img.isCover && (
                    <Button
                      size="small"
                      icon={<StarFilled />}
                      onClick={async () => {
                        await apiPost(`/api/v1/products/${params.id}/images/${img.id}/cover`);
                        message.success("已设为封面");
                        load();
                      }}
                    />
                  )}
                  <Popconfirm
                    title="删除该图片？"
                    onConfirm={async () => {
                      try {
                        await apiDelete(`/api/v1/products/${params.id}/images/${img.id}`);
                        message.success("已删除");
                        load();
                      } catch (e) {
                        message.error(e instanceof ApiError ? e.message : "删除失败");
                      }
                    }}
                  >
                    <Button size="small" danger icon={<DeleteOutlined />} />
                  </Popconfirm>
                </Space>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
