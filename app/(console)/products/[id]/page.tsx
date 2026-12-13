"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  App,
  Button,
  Card,
  Col,
  Descriptions,
  Form,
  Image,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Row,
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
import { uploadProductImage } from "@/lib/products/upload-client";
import {
  PRODUCT_STATUSES,
  PRODUCT_STATUS_LABELS,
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
  const [editOpen, setEditOpen] = useState(false);
  const [editForm] = Form.useForm();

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

  /** COS 直传三步（共享工具） */
  async function customUpload(options: UploadRequestOption) {
    const { file, onSuccess, onError } = options;
    try {
      setUploading(true);
      await uploadProductImage(params.id, file as File);
      onSuccess?.({});
      message.success("图片已上传");
      load();
    } catch (e) {
      message.error(e instanceof ApiError ? e.message : "上传失败");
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

  function openEdit() {
    editForm.setFieldsValue({
      name: data!.name,
      server: data!.server ?? "",
      school: data!.school ?? "",
      level: data!.level ?? undefined,
      characterName: data!.characterName ?? "",
      accountNo: data!.accountNo ?? "",
      sellingPrice: data!.sellingPrice != null ? Number(data!.sellingPrice) : undefined,
      dealPrice: data!.dealPrice != null ? Number(data!.dealPrice) : undefined,
      remark: data!.remark ?? "",
      status: data!.status,
    });
    setEditOpen(true);
  }

  async function submitEdit() {
    const v = await editForm.validateFields();
    try {
      const { status, ...fields } = v;
      await apiPatch(`/api/v1/products/${params.id}`, {
        ...fields,
        sellingPrice: v.sellingPrice ?? null,
        dealPrice: v.dealPrice ?? null,
      });
      // 状态变更走状态机校验端点
      if (status && status !== data!.status) {
        await apiPost(`/api/v1/products/${params.id}/status`, { status });
      }
      message.success("商品已更新");
      setEditOpen(false);
      load();
    } catch (e) {
      message.error(e instanceof ApiError ? e.message : "更新失败");
    }
  }

  return (
    <div>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          marginBottom: 16,
          flexWrap: "wrap",
        }}
      >
        <Link href="/products">
          <Button icon={<ArrowLeftOutlined />}>返回</Button>
        </Link>
        <Typography.Title level={4} style={{ margin: 0, fontWeight: 650 }}>
          {data.name}
        </Typography.Title>
        <ProductStatusTag status={data.status} labels={PRODUCT_STATUS_LABELS} />
        <span style={{ flex: 1 }} />
        <Button onClick={openEdit}>编辑</Button>
      </div>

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

      {/* 编辑商品信息 */}
      <Modal
        title="编辑商品"
        open={editOpen}
        onOk={submitEdit}
        onCancel={() => setEditOpen(false)}
        destroyOnClose
        width={640}
      >
        <Form form={editForm} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item name="name" label="商品名称" rules={[{ required: true, message: "请输入名称" }]}>
            <Input placeholder="如：175化生寺满修号" />
          </Form.Item>
          <Row gutter={12}>
            <Col span={8}>
              <Form.Item name="status" label="状态">
                <Select
                  options={[
                    { value: data.status, label: `${PRODUCT_STATUS_LABELS[data.status as ProductStatus]}（当前）` },
                    ...nextStatuses.map((s) => ({ value: s, label: PRODUCT_STATUS_LABELS[s] })),
                  ]}
                />
              </Form.Item>
            </Col>
            <Col span={10}>
              <Form.Item name="server" label="服务器">
                <Input placeholder="紫禁城" />
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item name="level" label="等级">
                <InputNumber min={1} max={999} placeholder="175" style={{ width: "100%" }} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="school" label="门派">
                <Input placeholder="化生寺" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="characterName" label="角色名称">
                <Input placeholder="角色名" />
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item name="sellingPrice" label="期望售价">
                <InputNumber min={0} precision={2} placeholder="8800.00" style={{ width: "100%" }} />
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item name="dealPrice" label="成交价">
                <InputNumber min={0} precision={2} placeholder="成交后填写" style={{ width: "100%" }} />
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item name="accountNo" label="账号编号">
                <Input placeholder="编号" />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="remark" label="备注">
                <Input.TextArea rows={2} placeholder="装备、宝宝情况等" />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>
    </div>
  );
}
