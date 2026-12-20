// API utility functions
import {
  http,
  HttpError,
  setAuthToken,
  setRefreshToken,
  clearAuthTokens,
  getAuthToken,
} from "./http";
import {
  cacheHealthReportPdf,
  getCachedHealthReportPdf,
  getHealthReportPdfCacheKey,
} from "./healthReportPdfCache";
import { getEncryptedItem } from "./encryption";
import { STORAGE_KEYS } from "./storageKeys";
import {
  formatLocalDateTimeForApi,
  getLocalOffsetMinutes,
} from "./localDateTime";

// ==================== 类型定义 ====================

// 认证相关类型
export interface EmailCheckIn {
  email: string;
}

export interface EmailCheckOut {
  exists: boolean;
}

export interface SendCodeIn {
  email: string;
  purpose?: string; // default: "register"
}

export interface SendCodeOut {
  ok: boolean;
}

export interface CodeVerifyIn {
  email: string;
  code: string;
  purpose: string;
}

export interface CodeVerifyOut {
  ok: boolean;
  vs_token?: string | null;
}

export interface LoginPasswordCheckIn {
  email: string;
  password: string;
}

export interface LoginPasswordCheckOut {
  ok: boolean;
  detail?: string | null;
}

export interface LoginConfirmIn {
  email: string;
  password: string;
  code: string;
}

// Deprecated: Use LoginConfirmIn instead
export interface LoginIn {
  email: string;
  password: string;
}

export interface TokenOut {
  access: string;
  refresh: string;
}

export interface RefreshIn {
  refresh: string;
}

export interface RegisterCompleteIn {
  email: string;
  code: string;
  first_name: string;
  last_name: string;
  phone: string;
  birthday: string;
  address: string;
  invite_code?: string | null;
  partner_invite_code?: string | null;
  receive_marketing_message: boolean;
  password1: string;
  password2: string;
}

export interface MeOut {
  id: string;
  email: string;
  first_name?: string | null;
  last_name?: string | null;
  birthday?: string | null;
  birthday_updated_at?: string | null;
  phone?: string | null;
  avatar_url?: string | null;
  address?: string | null;
  receive_marketing_message: boolean;
  role: string;
  is_email_verified: boolean;
  invite_code?: string | null;
  is_member?: boolean; // default: false
  is_groomer: boolean;
}

export interface SocialLoginIn {
  provider: string;
  id_token?: string | null;
  access_token?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  birthday?: string | null;
}

export interface ForgotPasswordSendIn {
  email: string;
}

export interface ForgotPasswordSendOut {
  ok: boolean;
  send_count: number;
}

export interface ForgotPasswordResetIn {
  vs_token: string;
  password1: string;
  password2: string;
}

export interface OkOut {
  ok?: boolean;
}

export type UnknownObjectOut = Record<string, unknown>;

export interface UnknownPageOut<T = UnknownObjectOut> {
  total: number;
  page: number;
  page_size: number;
  items: T[];
}

// 服务目录类型
export interface ServiceItemOut {
  id: number;
  name: string;
  description?: string | null;
  price: number | string;
  display_order?: number | null;
}

export interface ServiceWeightPriceOut {
  id: number;
  pet_type: string;
  min_weight_kg: number | string;
  max_weight_kg?: number | string | null;
  price: number | string;
  label?: string | null;
  surcharge_ratio_a?: number | string;
  surcharge_ratio_b?: number | string;
  surcharge_ratio_c?: number | string;
}

export interface ServiceOut {
  id: number;
  name: string;
  type: string;
  description?: string | null;
  base_price: number | string;
  base_amount?: number | string | null;
  breed_surcharge_amount?: number | string | null;
  breed_surcharge_labels?: string[] | null;
  pricing_pet_type?: string | null;
  weight_price_id?: number | null;
  service_time?: string | null;
  mobile_van_service_amount?: number | string;
  safety_insurance_amount?: number | string;
  items?: ServiceItemOut[] | null;
}

export interface AddOnOut {
  id: number;
  name: string;
  description?: string | null;
  price: number | string;
  is_variable: boolean;
  service_time?: string | null;
  label?: string | null;
  most_popular?: boolean | null;
  included_in_membership?: boolean | null;
}

// 宠物管理类型
export interface PetOut {
  id: number;
  name: string;
  pet_type: string;
  breed?: string | null;
  mixed_breed?: boolean | null;
  precise_type?: string | null;
  birthday?: string | null;
  gender?: string | null;
  weight_value?: number | string | null;
  weight_unit?: string | null;
  coat_condition?: string | null;
  approve_shave?: boolean; // default: false
  behavior?: string | null;
  grooming_frequency?: string | null;
  primary_photo?: string | null; // 主照片 URL
  photos?: string[]; // 照片 URL 数组
  reference_photos?: string[]; // 参考照片 URL 数组
  special_notes?: string | null;
  used_in_booking?: boolean;
  memorialized_at?: string | null;
  is_memorialized?: boolean;
  photo_ids?: number[]; // 照片 ID 数组
  reference_photo_ids?: number[]; // 参考照片 ID 数组
}

export interface CarePassportOut {
  questionnaire: Record<string, unknown>;
  progress: number;
  completed: boolean;
  version: number;
}

export async function getCarePassport(petId: number): Promise<CarePassportOut> {
  const response = await http.get<CarePassportOut>(`/api/pets/pets/${petId}/care-passport`);
  return response.data;
}

export async function saveCarePassport(petId: number, questionnaire: Record<string, unknown>, page: number): Promise<CarePassportOut> {
  const response = await http.patch<CarePassportOut>(`/api/pets/pets/${petId}/care-passport`, { questionnaire, page });
  return response.data;
}

export interface PetPageOut {
  total: number;
  page: number;
  page_size: number;
  items: PetOut[];
}

export interface PetBreedOut {
  id: number;
  pet_type: string;
  breed: string;
}

export interface MessageOut {
  id: number;
  channel: string;
  type: string;
  title: string;
  content: string;
  link_text?: string | null;
  link_uri?: string | null;
  sent_at: string;
  is_read: boolean;
}

export type MessageScope = "user" | "groomer" | "all";

export interface MessagePageOut {
  total: number;
  page: number;
  page_size: number;
  items: MessageOut[];
}

export interface MessageUnreadSummaryOut {
  scope: MessageScope;
  unread_count: number;
  has_unread: boolean;
}

// PetPayload 用于提交预约时的宠物信息
export interface PetPayload {
  id?: number | null;
  name: string;
  pet_type: string;
  breed?: string | null;
  mixed_breed?: boolean;
  precise_type?: string | null;
  birthday?: string | null;
  gender?: string | null;
  weight_value?: number | string | null;
  weight_unit?: string;
  coat_condition?: string | null;
  approve_shave?: boolean | null;
  behavior?: string | null;
  grooming_frequency?: string | null;
  special_notes?: string | null;
  photo_ids?: number[];
  reference_photo_ids?: number[];
}

export interface CreatePetParams {
  name: string;
  pet_type?: string;
  breed?: string;
  mixed_breed?: boolean;
  precise_type?: string;
  birthday?: string | null;
  gender?: string;
  weight_value?: number | null;
  weight_unit?: string;
  coat_condition?: string;
  approve_shave?: boolean | null;
  behavior?: string;
  grooming_frequency?: string;
  special_notes?: string;
}

// OpenAPI: PetCreateIn 包含照片字段
export interface PetCreateIn extends CreatePetParams {
  photo_ids?: number[] | null;
  reference_photo_ids?: number[] | null;
}

// 预约管理类型
export interface BookingOut {
  id: number;
  order_code?: string | null;
  status: string;
  scheduled_time?: string | null;
  deposit_amount: number | string;
  final_amount: number | string;
}

export interface CreateBookingParams {
  pet_id: number;
  service_id: number;
  scheduled_time?: string | null;
  notes?: string;
  guest_id?: string | null;
}

// 地址相关类型
export interface AddressOut {
  id: number;
  address: string;
  city: string;
  province: string;
  postal_code: string;
  service_type: string;
  is_default: boolean;
  label?: string | null;
  service_area_id?: number | null;
  service_area_label?: string | null;
  mobile_van_service_amount?: number | string;
  safety_insurance_amount?: number | string;
}

export interface AddressIn {
  id?: number | null;
  service_area_id?: number | null;
  address: string;
  city: string;
  province: string;
  postal_code: string;
  service_type: string;
}

export interface AddressManageIn {
  service_area_id?: number | null;
  address: string;
  city: string;
  province: string;
  postal_code: string;
  service_type: string;
  label?: string | null;
  is_default?: boolean; // default: false
}

export interface AddressUpdateIn {
  service_area_id?: number | null;
  address?: string | null;
  city?: string | null;
  province?: string | null;
  postal_code?: string | null;
  service_type?: string | null;
  label?: string | null;
  is_default?: boolean | null;
}

export interface AddressPageOut {
  total: number;
  page: number;
  page_size: number;
  items: AddressOut[];
}

export interface ProvinceOut {
  code: string;
  name: string;
}

export interface ServiceAreaOut {
  id: number;
  province_code: string;
  province_name: string;
  city: string;
  label: string;
  mobile_van_service_amount?: number | string;
  safety_insurance_amount?: number | string;
}

export interface GroomerServiceAreaOut {
  id: number;
  service_area_id: number;
  province_code: string;
  province_name: string;
  city: string;
  label: string;
}

export interface GroomerServiceAreaManageIn {
  service_area_ids: number[];
}

// Booking submit types
export interface TimeSlotIn {
  date: string; // ISO date string (YYYY-MM-DD)
  slot: string; // Time slot identifier (e.g., "morning", "afternoon")
}

export interface BookingSubmitIn {
  service_id: number;
  add_on_ids?: number[];
  weight_value?: number | string | null;
  weight_unit?: string; // default: "kg"
  pet_type?: string; // default: "other"
  breed?: string | null;
  membership_plan_id?: number | null;
  open_membership?: boolean; // default: false
  use_membership_discount?: boolean; // default: true
  use_gift_coupon?: boolean; // default: false
  use_birthday_coupon?: boolean; // default: false
  use_custom_coupon?: boolean; // default: false
  selected_coupon_ids?: number[];
  address: AddressIn;
  pet: PetPayload;
  preferred_time_slots?: TimeSlotIn[];
  notes?: string; // default: ""
  store_id?: number | null;
}

// Booking quote types
export interface BookingQuoteIn {
  service_id: number;
  add_on_ids?: number[]; // default: []
  weight_value?: number | string | null;
  weight_unit?: string; // default: "kg"
  pet_type?: string; // default: "other"
  breed?: string | null;
  membership_plan_id?: number | null;
  open_membership?: boolean; // default: false
  use_membership_discount?: boolean; // default: true
  use_gift_coupon?: boolean; // default: false
  use_birthday_coupon?: boolean; // default: false
  use_custom_coupon?: boolean; // default: false
  selected_coupon_ids?: number[];
  service_area_id?: number | null;
  service_type?: string;
}

export interface BookingPriceBreakdown {
  pricing_pet_type: string;
  base_package_amount: number | string;
  breed_surcharge_amount: number | string;
  breed_surcharge_labels?: string[]; // default: []
  package_amount: number | string;
  addons_amount: number | string;
  mobile_van_service_amount?: number | string;
  safety_insurance_amount?: number | string;
  membership_fee: number | string;
  discount_rate: number | string;
  discount_amount: number | string;
  coupon_amount: number | string;
  pre_gst_total?: number | string;
  gst_rate?: number | string;
  gst_amount?: number | string;
  service_settlement_basis?: number | string;
  payable_amount: number | string;
  used_coupon_ids?: number[]; // default: []
  currency?: string; // default: "cad"
}

export interface BookingListOut {
  id: number;
  pet_id?: number | null;
  has_health_questionnaire?: boolean;
  order_code?: string | null;
  status: string;
  hero_stage?: "handover_checkout" | "service_completed" | null;
  has_health_report?: boolean;
  has_review?: boolean;
  refunded_amount?: number | string;
  notes?: string | null;
  adjustment_status?: string | null;
  status_updated_at?: string | null;
  pet_name?: string | null;
  service_name?: string | null;
  address?: string | null;
  service_type?: string | null;
  scheduled_time?: string | null;
  scheduled_time_utc?: string | null;
  business_timezone?: string | null;
  payment_summary?: BookingListPaymentSummaryOut | null;
  payment_due_at?: string | null;
  canceled_at?: string | null;
  cancel_reason?: string | null;
  canceled_by?: string | null;
}

export interface BookingListPaymentSummaryOut {
  current_total_amount: number | string;
  paid_amount: number | string;
  due_amount: number | string;
  action: string;
  pending_adjustment_amount?: number | string | null;
  proposed_total_amount?: number | string | null;
}

export interface BookingPageOut {
  total: number;
  page: number;
  page_size: number;
  items: BookingListOut[];
}

export interface BookingPaymentOut {
  id: number;
  kind: string;
  amount: number | string;
  currency: string;
  status: string;
  retryable?: boolean;
  payment_method?: PaymentMethodOut | null;
  created_at?: string | null;
  refunded_payment_id?: number | null;
  refund_breakdown?: Record<string, number | string> | null;
}

export interface BookingReceiptOut {
  gst_label: string;
  number: string;
  pet_name: string;
  groomer_name: string;
  scheduled: string;
  has_refund: boolean;
  refund_reason: string;
  gst_number: string;
  groups: Array<{
    id: number;
    kind: string;
    items: Array<{ label: string; amount: string }>;
    subtotal: string;
    gst: string;
    total: string;
    created_at: string;
    refunds: Array<{ id: number; status: "paid" | "pending"; reason: string; items?: Array<{ label: string; amount: string }>; subtotal: string | null; gst: string | null; total: string; created_at: string }>;
  }>;
  methods: Array<{ id: number; brand: string; last4: string }>;
}

export interface BookingAdjustmentOut {
  id: number;
  kind: string;
  amount: number | string;
  status: string;
  description?: string | null;
  details?: Record<string, unknown>;
  display_items?: Array<{ label: string; amount: number | string }>;
  created_at: string;
  decided_at?: string | null;
  paid_at?: string | null;
  subtotal_amount?: number | string;
  discount_amount?: number | string;
  gst_amount?: number | string;
  quoted_total_amount?: number | string;
  paid_before_amount?: number | string;
}

export interface ReviewSummaryOut {
  id: number;
  rating: number;
  technical_rating?: number;
  attitude_rating?: number;
  environment_rating?: number;
  comment?: string | null;
  groomer_reply?: string | null;
  groomer_replied_at?: string | null;
  tip_amount?: number | string;
  created_at: string;
}

export interface PetOwnerComplaintOut {
  id: number;
  content: string;
  submitted_at: string;
}

export interface BookingDetailOut {
  id: number;
  created_at?: string | null;
  groomer_name?: string | null;
  receipt?: BookingReceiptOut | null;
  pet_id?: number | null;
  order_code?: string | null;
  status: string;
  hero_stage?: "handover_checkout" | "service_completed" | null;
  has_health_report?: boolean;
  health_report_id?: number | null;
  tip_status?: "not_tipped" | "processing" | "succeeded" | "failed";
  tip_decision?: "" | "tipped" | "declined" | "system_closed";
  can_review?: boolean;
  review_deadline?: string | null;
  scheduled_time?: string | null;
  scheduled_time_utc?: string | null;
  business_timezone?: string | null;
  user_phone?: string | null;
  payment_due_at?: string | null;
  canceled_at?: string | null;
  cancel_reason?: string | null;
  canceled_by?: string | null;
  notes?: string | null;
  preferred_time_slots?: Record<string, unknown>[];
  time_options?: InvitationDecisionTimeOptionIn[];
  address_snapshot?: Record<string, unknown>;
  pet_snapshot?: Record<string, unknown>;
  pet_avatar?: string | null;
  package_snapshot?: Record<string, unknown>;
  addons_snapshot?: Record<string, unknown>[];
  membership_snapshot?: Record<string, unknown>;
  coupon_snapshot?: Record<string, unknown>;
  used_coupons?: Array<{
    id: number;
    template_name: string;
    category: string;
    type: string;
    amount: number | string;
    expires_at?: string | null;
  }>;
  pricing_snapshot?: Record<string, unknown>;
  package_amount: number | string;
  addons_amount: number | string;
  mobile_van_service_amount?: number | string;
  safety_insurance_amount?: number | string;
  membership_fee: number | string;
  discount_rate: number | string;
  discount_amount: number | string;
  coupon_amount: number | string;
  pre_gst_total?: number | string;
  gst_rate?: number | string;
  gst_amount?: number | string;
  service_settlement_basis_amount?: number | string;
  payable_amount: number | string;
  deposit_amount: number | string;
  final_amount: number | string;
  refunded_amount?: number | string;
  cancellation_refund_status?: "pending" | "failed" | null;
  refund_breakdown?: Record<string, number | string>[];
  payments?: BookingPaymentOut[];
  adjustments?: BookingAdjustmentOut[];
  checkout_adjustment?: { display_items: NonNullable<BookingAdjustmentOut["display_items"]>; savings: string } | null;
  review?: ReviewSummaryOut | null;
  complaint?: PetOwnerComplaintOut | null;
  health_report?: {
    id: number;
    summary?: string | null;
    pet_condition?: string | null;
    behavior_notes?: string | null;
    recommendations?: string | null;
    updated_at?: string | null;
    pdf_url?: string | null;
  } | null;
}

export interface BookingUpdateOut extends BookingOut {
  payment_due_at?: string | null;
}

// 门店相关类型
export interface StoreLocationOut {
  id: number;
  name: string;
  address: string;
  city: string;
  province: string;
  postal_code: string;
}

// ==================== 认证相关 API ====================

/**
 * 检查邮箱是否已注册
 */
export async function checkEmailRegistered(
  email: string
): Promise<EmailCheckOut> {
  const response = await http.post<EmailCheckOut>(
    "/api/auth/email/check",
    { email },
    { skipAuth: true }
  );
  return response.data;
}

/**
 * 发送验证码
 */
export async function sendCode(data: SendCodeIn): Promise<SendCodeOut> {
  const response = await http.post<SendCodeOut>(
    "/api/auth/send_code",
    { email: data.email, purpose: data.purpose || "register" },
    { skipAuth: true }
  );
  return response.data;
}

/**
 * 验证验证码
 */
export async function verifyCode(data: CodeVerifyIn): Promise<CodeVerifyOut> {
  const response = await http.post<CodeVerifyOut>(
    "/api/auth/code/verify",
    data,
    { skipAuth: true }
  );
  return response.data;
}

/**
 * 检查密码是否正确（登录前验证）
 */
export async function loginPasswordCheck(
  data: LoginPasswordCheckIn
): Promise<LoginPasswordCheckOut> {
  const response = await http.post<LoginPasswordCheckOut>(
    "/api/auth/login/password-check",
    data,
    { skipAuth: true }
  );
  return response.data;
}

/**
 * 用户登录（需要验证码）
 */
export async function login(data: LoginConfirmIn): Promise<TokenOut> {
  const response = await http.post<TokenOut>("/api/auth/login", data, {
    skipAuth: true,
  });

  // 自动保存 token（加密存储）
  await setAuthToken(response.data.access);
  await setRefreshToken(response.data.refresh);

  return response.data;
}

/**
 * 刷新访问令牌
 */
export async function refreshToken(refresh: string): Promise<TokenOut> {
  const response = await http.post<TokenOut>(
    "/api/auth/refresh",
    { refresh },
    { skipAuth: true }
  );

  // 自动保存新的 token（加密存储）
  await setAuthToken(response.data.access);
  await setRefreshToken(response.data.refresh);

  return response.data;
}

/**
 * 完成注册
 */
export async function registerComplete(
  data: RegisterCompleteIn
): Promise<TokenOut> {
  const response = await http.post<TokenOut>(
    "/api/auth/register/complete",
    data,
    { skipAuth: true }
  );

  // 自动保存 token（加密存储）
  await setAuthToken(response.data.access);
  await setRefreshToken(response.data.refresh);

  return response.data;
}

/**
 * 获取当前用户信息
 */
export async function getCurrentUser(): Promise<MeOut> {
  const response = await http.get<MeOut>("/api/auth/me");
  return response.data;
}

/**
 * 更新用户个人信息
 */
export interface UpdateUserInfoIn {
  first_name?: string | null;
  last_name?: string | null;
  birthday?: string | null;
  phone?: string | null;
  receive_marketing_message?: boolean | null;
}

// OpenAPI: ProfileUpdateIn 与 UpdateUserInfoIn 字段一致
export type ProfileUpdateIn = UpdateUserInfoIn;

export interface AvatarOut {
  url: string;
}

export interface PasswordChangeIn {
  old_password: string;
  password1: string;
  password2: string;
}

export async function updateUserInfo(data: UpdateUserInfoIn): Promise<MeOut> {
  const response = await http.patch<MeOut>("/api/auth/me", data);
  return response.data;
}

/**
 * 上传用户头像
 */
export async function uploadAvatar(
  file: File,
  onProgress?: (progress: number) => void
): Promise<AvatarOut> {
  return uploadFileWithProgress(
    "/api/auth/avatar",
    file,
    onProgress
  ) as Promise<AvatarOut>;
}

/**
 * 修改密码
 */
export async function changePassword(data: PasswordChangeIn): Promise<OkOut> {
  const response = await http.post<OkOut>("/api/auth/password/change", data);
  return response.data;
}

/**
 * 发送密码重置验证码
 */
export async function sendPasswordResetCode(
  email: string
): Promise<ForgotPasswordSendOut> {
  const response = await http.post<ForgotPasswordSendOut>(
    "/api/auth/password/forgot/send",
    { email },
    { skipAuth: true }
  );
  return response.data;
}

/**
 * 验证密码重置验证码
 */
export async function verifyPasswordResetCode(
  data: CodeVerifyIn
): Promise<CodeVerifyOut> {
  const response = await http.post<CodeVerifyOut>(
    "/api/auth/password/forgot/verify",
    data,
    { skipAuth: true }
  );
  return response.data;
}

/**
 * 重置密码
 */
export async function resetPassword(
  data: ForgotPasswordResetIn
): Promise<OkOut> {
  const response = await http.post<OkOut>(
    "/api/auth/password/forgot/reset",
    data,
    { skipAuth: true }
  );
  return response.data;
}

/**
 * 用户登出（清除本地 token）
 */
export async function logout(): Promise<void> {
  await clearAuthTokens();
}

/**
 * 社交登录（Google/Facebook 等）
 * 添加了重试机制以处理网络连接问题
 */
export async function socialLogin(data: SocialLoginIn): Promise<TokenOut> {
  // 添加调试信息
  if (import.meta.env.DEV || import.meta.env.VITE_DEBUG === "true") {
    console.log("[Social Login] Request data:", {
      provider: data.provider,
      hasIdToken: !!data.id_token,
      hasAccessToken: !!data.access_token,
      firstName: data.first_name,
      lastName: data.last_name,
    });
  }

  try {
    const response = await http.post<TokenOut>("/api/auth/social/login", data, {
      skipAuth: true,
      retry: 2, // 重试 2 次（总共 3 次尝试）
      retryDelay: 1000, // 每次重试延迟 1 秒
      timeout: 30000, // 30 秒超时
    });

    // 自动保存 token（加密存储）
    await setAuthToken(response.data.access);
    await setRefreshToken(response.data.refresh);

    return response.data;
  } catch (error) {
    // 添加详细的错误日志
    console.error("[Social Login] Error details:", {
      error,
      provider: data.provider,
      url: "/api/auth/social/login",
      timestamp: new Date().toISOString(),
    });
    throw error;
  }
}

// ==================== 服务目录 API ====================

/**
 * 获取服务列表
 */
export interface GetServicesIn {
  pet_type?: string;
  breed?: string;
  weight?: number | string;
  weight_unit?: string;
  service_area_id?: number | null;
}

export async function getServices(
  params?: GetServicesIn
): Promise<ServiceOut[]> {
  const queryParams = new URLSearchParams();
  if (params?.pet_type) queryParams.append("pet_type", params.pet_type);
  if (params?.breed) queryParams.append("breed", params.breed);
  if (
    params?.weight !== undefined &&
    params.weight !== null &&
    String(params.weight).trim() !== ""
  ) {
    queryParams.append("weight", String(params.weight));
  }
  if (params?.weight_unit)
    queryParams.append("weight_unit", params.weight_unit);
  if (params?.service_area_id) {
    queryParams.append("service_area_id", String(params.service_area_id));
  }

  const url = `/api/catalog/services${queryParams.toString() ? `?${queryParams.toString()}` : ""}`;
  const response = await http.get<ServiceOut[]>(url);
  return response.data;
}

/**
 * 获取附加服务列表
 */
export async function getAddOns(): Promise<AddOnOut[]> {
  const response = await http.get<AddOnOut[]>("/api/catalog/add_ons");
  return response.data;
}

// ==================== Membership Plans ====================

export interface MembershipBenefitOut {
  content: string;
  is_highlight: boolean;
  display_order: number;
}

export interface MembershipPlanOut {
  id: number;
  name: string;
  description?: string | null;
  fee: number | string;
  discount_rate: number | string;
  coupon_count: number;
  coupon_amount: number | string;
  duration_days: number;
  coupon_valid_days: number;
  benefits?: MembershipBenefitOut[] | null;
}

// 促销相关类型
export interface CouponOut {
  id: number;
  template_id: number;
  template_name?: string | null;
  type: string;
  category: string;
  apply_scope: string;
  amount: number | string;
  count?: number; // default: 1
  active_count?: number; // default: 0
  locked_count?: number; // default: 0
  used_count?: number; // default: 0
  valid_from?: string | null;
  expires_at?: string | null;
  status: string;
  notes?: string | null;
  activated_at?: string | null;
}

export interface CouponPageOut {
  total: number;
  page: number;
  page_size: number;
  items: CouponOut[];
}

export interface InviteBindIn {
  invite_code: string;
}

export interface MembershipCheckoutIn {
  plan_id: number;
}

export interface MembershipCheckoutOut {
  url: string;
  session_id: string;
  payment_id: number;
}

export interface MembershipInfoOut {
  is_member: boolean;
  start_at?: string | null;
  end_at?: string | null;
  plan_id?: number | null;
  plan_name?: string | null;
  discount_rate?: number | string | null;
  gift_coupons_remaining?: number; // default: 0
  last_payment_fee?: number | string | null;
  last_payment_gst?: number | string | null;
  last_payment_total?: number | string | null;
}

// 已废弃：redeemCouponCode 和 claimBirthdayCoupon 端点已从 API 中移除

/**
 * 获取会员套餐列表
 */
export async function getMembershipPlans(): Promise<MembershipPlanOut[]> {
  const response = await http.get<MembershipPlanOut[]>(
    "/api/promotions/membership_plans",
    {
      skipAuth: true,
    }
  );
  return response.data;
}

/**
 * 创建会员套餐结账会话（Stripe Checkout）
 */
export async function createMembershipCheckout(
  data: MembershipCheckoutIn
): Promise<MembershipCheckoutOut> {
  const response = await http.post<MembershipCheckoutOut>(
    "/api/promotions/membership/checkout",
    data
  );
  return response.data;
}

/**
 * 获取会员信息
 */
export async function getMembershipInfo(): Promise<MembershipInfoOut> {
  const response = await http.get<MembershipInfoOut>(
    "/api/promotions/membership/info"
  );
  return response.data;
}

/**
 * 获取我的优惠券列表（分页）
 */
export async function getMyCoupons(params?: {
  page?: number;
  page_size?: number;
  category?: string | null;
}): Promise<CouponPageOut> {
  const queryParams = new URLSearchParams();
  if (params?.page) queryParams.append("page", String(params.page));
  if (params?.page_size)
    queryParams.append("page_size", String(params.page_size));
  if (params?.category !== undefined) {
    queryParams.append("category", params.category || "");
  }

  const url = `/api/promotions/coupons${queryParams.toString() ? "?" + queryParams.toString() : ""}`;
  const response = await http.get<CouponPageOut>(url);
  return response.data;
}

/**
 * 绑定邀请码
 */
export async function bindInvitation(data: InviteBindIn): Promise<OkOut> {
  const response = await http.post<OkOut>("/api/promotions/invite/bind", data);
  return response.data;
}

// ==================== 宠物管理 API ====================

/**
 * 获取宠物列表（分页）
 */
export async function getPets(params?: {
  page?: number;
  page_size?: number;
}): Promise<PetPageOut> {
  const queryParams = new URLSearchParams();
  if (params?.page) queryParams.append("page", String(params.page));
  if (params?.page_size)
    queryParams.append("page_size", String(params.page_size));

  const url = `/api/pets/pets${queryParams.toString() ? "?" + queryParams.toString() : ""}`;
  const response = await http.get<PetPageOut>(url);
  return response.data;
}

/**
 * 获取单个宠物信息
 */
export async function getPet(petId: number): Promise<PetOut> {
  const response = await http.get<PetOut>(`/api/pets/pets/${petId}`);
  return response.data;
}

/**
 * 创建宠物
 */
export async function createPet(
  params: CreatePetParams,
  body?: { photo_ids?: number[] | null; reference_photo_ids?: number[] | null }
): Promise<PetOut> {
  // 将所有参数合并到 data 中
  const data: PetCreateIn = {
    name: params.name,
    ...(params.pet_type && { pet_type: params.pet_type }),
    ...(params.breed && { breed: params.breed }),
    ...(params.mixed_breed !== undefined && {
      mixed_breed: params.mixed_breed,
    }),
    ...(params.precise_type && { precise_type: params.precise_type }),
    ...(params.birthday && { birthday: params.birthday }),
    ...(params.gender && { gender: params.gender }),
    ...(params.weight_value !== undefined &&
      params.weight_value !== null && { weight_value: params.weight_value }),
    ...(params.weight_unit && { weight_unit: params.weight_unit }),
    ...(params.coat_condition && { coat_condition: params.coat_condition }),
    ...(params.approve_shave !== undefined && {
      approve_shave: params.approve_shave,
    }),
    ...(params.behavior && { behavior: params.behavior }),
    ...(params.grooming_frequency && {
      grooming_frequency: params.grooming_frequency,
    }),
    ...(params.special_notes && { special_notes: params.special_notes }),
    ...(body || { photo_ids: null, reference_photo_ids: null }),
  };

  const response = await http.post<PetOut>(`/api/pets/pets`, data);
  return response.data;
}

/**
 * 更新宠物信息
 */
export interface UpdatePetParams {
  name?: string | null;
  pet_type?: string | null;
  breed?: string | null;
  mixed_breed?: boolean | null;
  precise_type?: string | null;
  birthday?: string | null;
  gender?: string | null;
  weight_value?: number | null;
  weight_unit?: string | null;
  coat_condition?: string | null;
  approve_shave?: boolean | null;
  behavior?: string | null;
  grooming_frequency?: string | null;
  special_notes?: string | null;
}

// OpenAPI: PetUpdateIn 包含照片字段
export interface PetUpdateIn extends UpdatePetParams {
  photo_ids?: number[] | null;
  reference_photo_ids?: number[] | null;
}

export async function updatePet(
  petId: number,
  params: UpdatePetParams,
  body?: { photo_ids?: number[] | null; reference_photo_ids?: number[] | null }
): Promise<PetOut> {
  // OpenAPI: PUT 使用 requestBody (PetUpdateIn)，合并 params 与 body 为 JSON
  const data: PetUpdateIn = {
    ...(params.name !== undefined && { name: params.name }),
    ...(params.pet_type !== undefined && { pet_type: params.pet_type }),
    ...(params.breed !== undefined && { breed: params.breed }),
    ...(params.mixed_breed !== undefined && {
      mixed_breed: params.mixed_breed,
    }),
    ...(params.precise_type !== undefined && {
      precise_type: params.precise_type,
    }),
    ...(params.birthday !== undefined && { birthday: params.birthday }),
    ...(params.gender !== undefined && { gender: params.gender }),
    ...(params.weight_value !== undefined && {
      weight_value: params.weight_value,
    }),
    ...(params.weight_unit !== undefined && {
      weight_unit: params.weight_unit,
    }),
    ...(params.coat_condition !== undefined && {
      coat_condition: params.coat_condition,
    }),
    ...(params.approve_shave !== undefined && {
      approve_shave: params.approve_shave,
    }),
    ...(params.behavior !== undefined && { behavior: params.behavior }),
    ...(params.grooming_frequency !== undefined && {
      grooming_frequency: params.grooming_frequency,
    }),
    ...(params.special_notes !== undefined && {
      special_notes: params.special_notes,
    }),
    ...(body && {
      photo_ids: body.photo_ids ?? null,
      reference_photo_ids: body.reference_photo_ids ?? null,
    }),
  };
  const response = await http.put<PetOut>(`/api/pets/pets/${petId}`, data);
  return response.data;
}

/**
 * 删除宠物
 */
export async function deletePet(petId: number): Promise<OkOut> {
  const response = await http.delete<OkOut>(`/api/pets/pets/${petId}`);
  return response.data;
}

/**
 * 获取已纪念宠物列表（分页）
 */
export async function getMemorializedPets(params?: {
  page?: number;
  page_size?: number;
}): Promise<PetPageOut> {
  const queryParams = new URLSearchParams();
  if (params?.page) queryParams.append("page", String(params.page));
  if (params?.page_size)
    queryParams.append("page_size", String(params.page_size));

  const url = `/api/pets/pets/memorialized${queryParams.toString() ? "?" + queryParams.toString() : ""}`;
  const response = await http.get<PetPageOut>(url);
  return response.data;
}

/**
 * 纪念宠物
 */
export async function memorializePet(petId: number): Promise<OkOut> {
  const response = await http.post<OkOut>(
    `/api/pets/pets/${petId}/memorialize`
  );
  return response.data;
}

/**
 * 获取消息列表
 */
export async function getMessages(params?: {
  page?: number;
  page_size?: number;
  channel?: "in_app" | "email";
  scope?: MessageScope;
}): Promise<MessagePageOut> {
  const queryParams = new URLSearchParams();
  if (params?.page) queryParams.append("page", String(params.page));
  if (params?.page_size)
    queryParams.append("page_size", String(params.page_size));
  if (params?.channel) queryParams.append("channel", params.channel);
  if (params?.scope) queryParams.append("scope", params.scope);
  const url = `/api/messages${queryParams.toString() ? `?${queryParams.toString()}` : ""}`;
  const response = await http.get<MessagePageOut>(url);
  return response.data;
}

/**
 * 获取未读消息汇总
 */
export async function getMessageUnreadSummary(params?: {
  channel?: "in_app" | "email";
  scope?: MessageScope;
}): Promise<MessageUnreadSummaryOut> {
  const queryParams = new URLSearchParams();
  if (params?.channel) queryParams.append("channel", params.channel);
  if (params?.scope) queryParams.append("scope", params.scope);
  const url = `/api/messages/unread-summary${queryParams.toString() ? `?${queryParams.toString()}` : ""}`;
  const response = await http.get<MessageUnreadSummaryOut>(url);
  return response.data;
}

/**
 * 标记单条消息已读
 */
export async function markMessageRead(messageId: number): Promise<OkOut> {
  const response = await http.post<OkOut>(`/api/messages/${messageId}/read`);
  return response.data;
}

/**
 * 标记全部消息已读
 */
export async function markAllMessagesRead(params?: {
  channel?: "in_app" | "email";
  scope?: MessageScope;
}): Promise<OkOut> {
  const queryParams = new URLSearchParams();
  if (params?.channel) queryParams.append("channel", params.channel);
  if (params?.scope) queryParams.append("scope", params.scope);
  const url = `/api/messages/read_all${queryParams.toString() ? `?${queryParams.toString()}` : ""}`;
  const response = await http.post<OkOut>(url);
  return response.data;
}

/**
 * 删除单条消息
 */
export async function deleteMessage(messageId: number): Promise<OkOut> {
  const response = await http.delete<OkOut>(`/api/messages/${messageId}`);
  return response.data;
}

/**
 * 获取宠物品种列表
 */
export async function getPetBreeds(): Promise<PetBreedOut[]> {
  const response = await http.get<PetBreedOut[]>("/api/pets/breeds", {
    skipAuth: true,
  });
  return response.data;
}

/**
 * 上传宠物照片
 * @param file 图片文件
 * @param onProgress 上传进度回调 (0-100)
 * @returns 返回照片信息（包含 ID 和 URL）
 */
export interface PhotoUploadResponse {
  id: number;
  url: string; // 相对路径，例如 "/media/pets/anonymous/temp/photos/dog-2.jpg"
}

// OpenAPI: ImageUploadOut（groomer 申请图片上传）
export interface ImageUploadOut {
  id: number;
  url: string;
  category: string;
}

/**
 * 构建图片的完整 URL
 * @param relativeUrl 相对路径（例如 "/media/pets/anonymous/temp/photos/dog-2.jpg"）
 * @returns 图片 URL（开发环境使用 Vite 代理，生产环境使用 Cloudflare Pages Function 代理）
 */
export function buildImageUrl(relativeUrl: string): string {
  if (!relativeUrl) return "";
  // 如果已经是完整 URL，直接返回
  if (relativeUrl.startsWith("http://") || relativeUrl.startsWith("https://")) {
    return relativeUrl;
  }

  // 确保 relativeUrl 以 / 开头
  const path = relativeUrl.startsWith("/") ? relativeUrl : `/${relativeUrl}`;

  // 开发环境和生产环境都使用相对路径，通过代理转发
  // - 开发环境：通过 Vite 代理（vite.config.ts）
  // - 生产环境：通过 Cloudflare Pages Function（functions/media/[[path]].ts）
  return path;
}

export async function uploadPetPhoto(
  file: File,
  onProgress?: (progress: number) => void
): Promise<PhotoUploadResponse> {
  return uploadFileWithProgress("/api/pets/photos", file, onProgress);
}

/**
 * 上传参考照片
 * @param file 图片文件
 * @param onProgress 上传进度回调 (0-100)
 * @returns 返回照片信息（包含 ID 和 URL）
 */
export async function uploadReferencePhoto(
  file: File,
  onProgress?: (progress: number) => void
): Promise<PhotoUploadResponse> {
  return uploadFileWithProgress("/api/pets/reference_photos", file, onProgress);
}

// ==================== Groomer Apply API ====================

export interface ApplyReferenceIn {
  name: string;
  email: string;
}

export interface ApplySubmitIn {
  email?: string | null;
  first_name: string;
  last_name: string;
  birthday: string;
  address: string;
  phone: string;
  has_valid_work_permit_or_sin: boolean;
  years_bathing_experience?: number | null;
  service_pets?: string[];
  pet_type?: string | null;
  provided_services?: string[];
  current_work_places?: string[];
  has_driver_license?: boolean | null;
  has_grooming_van?: boolean | null;
  has_references?: boolean;
  references?: ApplyReferenceIn[];
  where_learn_bathing?: string | null;
  work_image_ids?: number[];
  environment_image_ids?: number[];
  showcase_profile_on?: string | null;
  showcase_link?: string | null;
  has_bathing_experience: boolean;
  has_grooming_experience: boolean;
  hear_about_us: string;
  password1?: string | null;
  password2?: string | null;
  code?: string | null;
}

export interface ApplySubmitOut {
  ok: boolean;
  application_id: number;
  status: string;
  user_id: string;
}

export interface ApplyStatusOut {
  authenticated: boolean;
  is_registered: boolean;
  is_groomer: boolean;
  has_application: boolean;
  application_status?: string | null;
  can_apply: boolean;
  detail?: string | null;
}

/**
 * 获取美容师申请状态
 */
export async function getGroomerApplyStatus(
  email?: string | null
): Promise<ApplyStatusOut> {
  const queryParams = new URLSearchParams();
  if (email !== undefined && email !== null) queryParams.append("email", email);
  const url = `/api/groomers/apply/status${queryParams.toString() ? `?${queryParams.toString()}` : ""}`;
  const response = await http.get<ApplyStatusOut>(url, { skipAuth: true });
  return response.data;
}

/**
 * 提交美容师申请
 */
export async function submitGroomerApply(
  data: ApplySubmitIn
): Promise<ApplySubmitOut> {
  const response = await http.post<ApplySubmitOut>(
    "/api/groomers/apply/submit",
    data
  );
  return response.data;
}

/**
 * 上传美容师申请图片
 */
export async function uploadGroomerApplyImage(
  file: File,
  category: string,
  email?: string | null,
  onProgress?: (progress: number) => void
): Promise<ImageUploadOut> {
  const queryParams = new URLSearchParams();
  queryParams.append("category", category);
  if (email !== undefined && email !== null) queryParams.append("email", email);
  const url = `/api/groomers/apply/upload_image?${queryParams.toString()}`;
  return uploadFileWithProgress<ImageUploadOut>(url, file, onProgress);
}

/**
 * 使用 XMLHttpRequest 上传文件，支持进度回调
 */
async function uploadFileWithProgress<T = PhotoUploadResponse>(
  url: string,
  file: File,
  onProgress?: (progress: number) => void,
  fields?: Record<string, string>,
  headers?: Record<string, string>,
  skipAuth = false
): Promise<T> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const formData = new FormData();
    formData.append("file", file);
    Object.entries(fields ?? {}).forEach(([key, value]) => {
      formData.append(key, value);
    });

    // 获取 API base URL
    const API_BASE_URL = import.meta.env.DEV
      ? "" // 开发环境使用相对路径，通过 Vite 代理
      : import.meta.env.VITE_API_BASE_URL || ""; // 生产环境默认使用相对路径
    const fullUrl = url.startsWith("http") ? url : `${API_BASE_URL}${url}`;

    // 上传进度事件
    xhr.upload.addEventListener("progress", (event) => {
      if (event.lengthComputable && onProgress) {
        const progress = Math.round((event.loaded / event.total) * 100);
        onProgress(progress);
      }
    });

    // 请求完成事件
    xhr.addEventListener("load", () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const response = JSON.parse(xhr.responseText) as T;
          resolve(response);
        } catch {
          reject(new Error("Failed to parse response"));
        }
      } else {
        reject(new Error(`Upload failed with status ${xhr.status}`));
      }
    });

    // 请求错误事件
    xhr.addEventListener("error", () => {
      reject(new Error("Network error during upload"));
    });

    // 请求中止事件
    xhr.addEventListener("abort", () => {
      reject(new Error("Upload was aborted"));
    });

    // 设置请求头（包括认证 token）
    xhr.open("POST", fullUrl);
    Object.entries(headers ?? {}).forEach(([key, value]) => {
      xhr.setRequestHeader(key, value);
    });

    // 获取并设置认证 token
    (async () => {
      try {
        const token = skipAuth ? null : await getEncryptedItem(STORAGE_KEYS.ACCESS_TOKEN);
        if (token) {
          xhr.setRequestHeader("Authorization", `Bearer ${token}`);
        }
        // 发送请求（FormData 会自动设置 Content-Type）
        xhr.send(formData);
      } catch (err) {
        reject(err);
      }
    })();
  });
}

// ==================== 预约管理 API ====================

/**
 * 获取门店列表
 */
export async function getStores(): Promise<StoreLocationOut[]> {
  const response = await http.get<StoreLocationOut[]>("/api/bookings/stores", {
    skipAuth: true,
  });
  return response.data;
}

/**
 * 获取地址列表（需要认证，分页）
 */
export async function getAddresses(params?: {
  page?: number;
  page_size?: number;
}): Promise<AddressPageOut> {
  const queryParams = new URLSearchParams();
  if (params?.page) queryParams.append("page", String(params.page));
  if (params?.page_size)
    queryParams.append("page_size", String(params.page_size));

  const url = `/api/bookings/addresses${queryParams.toString() ? "?" + queryParams.toString() : ""}`;
  const response = await http.get<AddressPageOut>(url);
  return response.data;
}

export async function getServiceAreaProvinces(): Promise<ProvinceOut[]> {
  const response = await http.get<ProvinceOut[]>(
    "/api/bookings/service_areas/provinces"
  );
  return response.data;
}

export async function getServiceAreas(params?: {
  province_code?: string;
}): Promise<ServiceAreaOut[]> {
  const queryParams = new URLSearchParams();
  if (params?.province_code)
    queryParams.append("province_code", params.province_code);
  const url = `/api/bookings/service_areas${queryParams.toString() ? `?${queryParams.toString()}` : ""}`;
  const response = await http.get<ServiceAreaOut[]>(url);
  return response.data;
}

/**
 * 创建地址
 */
export async function createAddress(
  data: AddressManageIn
): Promise<AddressOut> {
  const response = await http.post<AddressOut>("/api/bookings/addresses", data);
  return response.data;
}

/**
 * 更新地址
 */
export async function updateAddress(
  addressId: number,
  data: AddressUpdateIn
): Promise<AddressOut> {
  const response = await http.patch<AddressOut>(
    `/api/bookings/addresses/${addressId}`,
    data
  );
  return response.data;
}

/**
 * 删除地址
 */
export async function deleteAddress(addressId: number): Promise<OkOut> {
  const response = await http.delete<OkOut>(
    `/api/bookings/addresses/${addressId}`
  );
  return response.data;
}

/**
 * 设置默认地址
 */
export async function setDefaultAddress(addressId: number): Promise<OkOut> {
  const response = await http.post<OkOut>(
    `/api/bookings/addresses/${addressId}/default`,
    undefined
  );
  return response.data;
}

/**
 * 创建预约（已废弃，请使用 submitBooking）
 * @deprecated 此函数使用已废弃的端点，请使用 submitBooking 代替
 */
export async function createBooking(
  _params: CreateBookingParams
): Promise<BookingOut> {
  // 注意：旧的 /api/bookings/bookings 端点已从 API 中移除
  // 请使用 submitBooking 函数代替
  console.warn(
    "createBooking is deprecated. The /api/bookings/bookings endpoint has been removed. " +
      "Please use submitBooking with BookingSubmitIn format instead."
  );
  throw new Error(
    "createBooking is deprecated. Please use submitBooking with BookingSubmitIn format instead."
  );
}

/**
 * 获取预约报价（价格明细）
 */
export async function getBookingQuote(
  params: BookingQuoteIn
): Promise<BookingPriceBreakdown> {
  const response = await http.post<BookingPriceBreakdown>(
    "/api/bookings/quote",
    params
  );
  return response.data;
}

/**
 * 提交订单（使用完整的 BookingSubmitIn 格式）
 */
export async function submitBooking(
  params: BookingSubmitIn
): Promise<BookingOut> {
  const response = await http.post<BookingOut>("/api/bookings/submit", params);
  return response.data;
}

/**
 * 更新未支付预约。后端应限制仅 awaiting_payment 状态可更新，并同步 Stripe 订单金额/metadata。
 */
export async function updateAwaitingPaymentBooking(
  bookingId: number,
  params: BookingSubmitIn
): Promise<BookingUpdateOut> {
  const response = await http.patch<BookingUpdateOut>(
    `/api/bookings/${bookingId}`,
    params
  );
  return response.data;
}

/**
 * 获取我的预约列表（分页）
 */
export async function getMyBookings(params?: {
  group?: string;
  page?: number;
  page_size?: number;
}): Promise<BookingPageOut> {
  const queryParams = new URLSearchParams();
  if (params?.group) queryParams.append("group", params.group);
  if (params?.page) queryParams.append("page", String(params.page));
  if (params?.page_size)
    queryParams.append("page_size", String(params.page_size));

  const qs = queryParams.toString();
  const url = qs ? `/api/bookings/?${qs}` : "/api/bookings/";
  const response = await http.get<BookingPageOut>(url);
  return response.data;
}

/**
 * 获取预约详情
 */
export async function getBookingDetail(
  bookingId: number,
  checkoutSessionId?: string,
): Promise<BookingDetailOut> {
  const query = checkoutSessionId
    ? `?${new URLSearchParams({ checkout_session_id: checkoutSessionId })}`
    : "";
  const response = await http.get<BookingDetailOut>(`/api/bookings/${bookingId}${query}`);
  return response.data;
}

export async function getBookingReceiptPdf(bookingId: number): Promise<Blob> {
  const response = await http.get<Blob>(`/api/bookings/${bookingId}/receipt.pdf`);
  return response.data;
}

export async function updateBookingHealthInfo(
  bookingId: number,
  payload: BookingHealthInfoUpdateIn
): Promise<OkOut> {
  const response = await http.patch<OkOut>(
    `/api/bookings/${bookingId}/health_info`,
    payload
  );
  return response.data;
}

export interface AddOnRequestOut {
  id: number;
  status: string;
}

export interface ReviewCreatedOut {
  ok: boolean;
  review_id: number;
}

export interface GroomerConfirmIn {
  confirm?: boolean; // default: true
}

export interface AddOnRequestIn {
  amount: number;
  description?: string; // default: ""
}

export interface AddOnDecisionIn {
  approve?: boolean; // default: true
}

export interface ReviewCreateIn {
  rating: number;
  comment?: string; // default: ""
  technical_rating?: number | null;
  attitude_rating?: number | null;
  environment_rating?: number | null;
}

export interface BookingHealthInfoUpdateIn {
  coat_condition?: string | null;
  approve_shave?: boolean | null;
  behavior?: string | null;
  grooming_frequency?: string | null;
  special_notes?: string | null;
  questionnaire?: BookingHealthQuestionnaireIn | null;
}

export interface BookingHealthQuestionnaireIn {
  lifestyle: Record<string, unknown>;
  prevention: Record<string, unknown>;
  nutrition: Record<string, unknown>;
  medical: Record<string, unknown>;
  clinical: Record<string, unknown>;
}

export interface CancelBookingIn {
  reason?: string; // default: ""
}

export interface CancelQuoteOut {
  can_cancel: boolean;
  policy: string;
  blocked_reason?: string;
  fee_rate: number | string;
  refund_rate: number | string;
  paid_total: number | string;
  estimated_refund: number | string;
  late_minutes?: number | string | null;
  coupon_count?: number;
}

export interface GroomerCancelBookingPayloadIn {
  reason?: string; // default: ""
  description?: string; // default: ""
  intervention_required?: boolean; // default: false
}

export interface GroomerCancelBookingIn {
  description?: string;
  evidenceFile?: File | null;
  interventionRequired?: boolean;
  reason?: string;
}

export interface CheckOutOut {
  ok: boolean;
  status: string;
  payment_url?: string | null;
  session_id?: string | null;
  payment_id?: number | null;
  refund_amount?: number | string | null;
}

export interface GroomerProfileUpdateIn {
  first_name?: string | null;
  last_name?: string | null;
  birthday?: string | null;
  phone?: string | null;
}

export interface ReviewReplyIn {
  reply: string;
}

export interface ReviewReportIn {
  why: string;
  evidenceFile?: File | null;
}

export interface TechnicalSkillUpdateIn {
  description: string;
  evidence_image_id?: number | null;
}

export interface TechnicalSkillUpdateOut {
  ok: boolean;
  technical_skill: UnknownObjectOut;
}

export interface InvitationDecisionIn {
  action?: "confirm_original_time" | "propose_new_time" | "decline";
  accept?: boolean;
  confirmed_time?: InvitationDecisionTimeOptionIn | null;
  time_options?: InvitationDecisionTimeOptionIn[];
  note?: string;
}

export interface InvitationDecisionTimeOptionIn {
  date: string;
  slot: string;
  time: string;
  datetime_local?: string;
}

export interface ClientInvitationDecisionIn {
  accept?: boolean;
  selected_time?: InvitationDecisionTimeOptionIn | null;
}

export interface GroomerCheckUpIn {
  kind: string;
  weight_value?: number | string | null;
  weight_unit?: string;
  add_on_ids?: number[];
  personalization?: Record<string, unknown>;
  description?: string;
}

export interface GroomerCheckUpCheckoutIn {
  service_id?: number | null;
  weight_value?: number | string | null;
  weight_unit?: string;
  add_on_ids?: number[] | null;
  add_on_quantities?: Record<number, number>;
  personalization?: Record<string, unknown>;
  description?: string;
  before_photo_image_id?: number | null;
}

export interface GroomerCheckUpCheckoutOut {
  ok: boolean;
  request_ids: number[];
  amount: number | string;
  status: "payment_required" | "no_change" | string;
  final_amount?: number | string | null;
  display_items?: BookingAdjustmentOut["display_items"];
  payment_url?: string | null;
  session_id?: string | null;
  payment_id?: number | null;
}

export interface GroomerCheckUpPhotoUploadOut {
  id: number;
  url: string;
}

export interface CheckInObservationPhotoOut {
  id: number;
  url: string;
  original_filename: string;
  source_mime_type: string;
  normalized_mime_type: string;
  size_bytes: number;
}

export interface CheckInObservationOut {
  id: number | null;
  arrival_note: string;
  locked: boolean;
  photos: CheckInObservationPhotoOut[];
}

export type InspectionArea =
  | "skin"
  | "left_ear"
  | "right_ear"
  | "mouth"
  | "left_eye"
  | "right_eye"
  | "posture";
export type InspectionPhotoClassification = "normal" | "ai_scan";

export interface InspectionPhotoOut {
  id: number;
  area: InspectionArea;
  url: string;
  original_filename?: string;
  source_mime_type?: string;
  normalized_mime_type?: string;
  size_bytes?: number;
  classification: InspectionPhotoClassification | null;
  finding_hints: string[];
  description?: string;
  confirmed: boolean;
}

export interface PhotoHealthInspectionOut {
  id: number;
  booking_id: number;
  status:
    | "draft"
    | "submitted"
    | "analyzing"
    | "review"
    | "published"
    | "analysis_failed";
  current_step: number;
  observation_tags: string[];
  current_note: string;
  handover_note: string;
  overall_professional_impression:
    | ""
    | "grade_a"
    | "grade_b"
    | "grade_c"
    | "grade_d";
  step6_phase: "impression" | "notes";
  locked: boolean;
  pdf_generation_status?: "retry" | "running" | "succeeded" | "failed" | null;
  photos: InspectionPhotoOut[];
}

export interface PhotoHealthInspectionLookupOut {
  exists: boolean;
  inspection: PhotoHealthInspectionOut | null;
}

export interface PhotoHealthAreaResult {
  status: "normal" | "attention_needed";
  description: string;
}

export interface PhotoHealthAnalysisOut {
  job_id: number;
  status: "pending" | "running" | "succeeded" | "failed";
  area_results: Partial<
    Record<"skin" | "ear" | "mouth" | "eye" | "mobility", PhotoHealthAreaResult>
  >;
  area_errors: Record<string, string>;
  attempts: number;
  review_ready: boolean;
}

export interface PhotoHealthReportDraftOut {
  id: number;
  booking_id: number;
  pet: Record<string, unknown>;
  appointment: {
    scheduled_time?: string | null;
    service_name?: string;
    status: string;
  };
  original_insights: string;
  groomer_insights: string;
  ai_recommendation?: string;
  wellness_summary: Record<
    "skin" | "ear" | "mouth" | "eye" | "mobility",
    PhotoHealthAreaResult
  >;
  source_version: number;
  previewed_source_version: number | null;
  pdf_generation_status?: "retry" | "running" | "succeeded" | "failed" | null;
  photos: InspectionPhotoOut[];
  published?: boolean;
  report_id?: number;
  published_at?: string;
  pdf_url?: string;
}

export interface PublishedPetHealthReportOut {
  id: number;
  service_date?: string | null;
  groomer_name: string;
  service_name: string;
  grade: "A" | "B" | "C" | "D" | "not_enough_data";
  published_at: string;
}

export interface GroomerPetNoteOut {
  id: number;
  body: string;
  author_name: string;
  booking_id: number;
  created_at: string;
  service_date?: string | null;
}

export interface TerminateServiceIn {
  reason: string;
  description?: string;
  refundable_service_fee?: number | string;
  resolution: string;
}

export interface HealthReportIn {
  summary: string;
  pet_condition?: string;
  behavior_notes?: string;
  recommendations?: string;
}

export interface CashOutIn {
  amount: number | string;
}

export interface GroomerPendingBookingsIn {
  page?: number;
  page_size?: number;
}

export interface GroomerEarningsSummaryIn {
  date_from?: string | null;
  date_to?: string | null;
}

export interface GroomerEarningTransactionsIn {
  page?: number;
  page_size?: number;
}

export interface GroomerScheduleIn {
  service_date: string;
  page?: number;
  page_size?: number;
}

export interface GroomerScheduleNearestConflictIn {
  datetime_local: string;
  exclude_booking_id?: number | null;
}

export interface GroomerHistoryIn {
  pet_name?: string | null;
  date_from?: string | null;
  date_to?: string | null;
  page?: number;
  page_size?: number;
}

export type GroomerProfileOut = UnknownObjectOut;
export type GroomerPayoutSummaryOut = UnknownObjectOut;
export type GroomerPayoutLinkOut = UnknownObjectOut;
export type GroomerPerformanceOut = UnknownObjectOut;
export type GroomerDashboardSummaryOut = UnknownObjectOut;
export type GroomerCurrentBookingOut = (UnknownObjectOut & {
  booking?: UnknownObjectOut | null;
  report_interactions?: UnknownObjectOut[];
}) | null;
export type GroomerBookingDetailOut = BookingDetailOut;
export interface GroomerPendingTimeSlotOut {
  date: string;
  slot: string;
  time?: string;
  datetime_local?: string;
}

export interface GroomerPendingInvitationOut {
  invitation_id: number;
  invitation_status?: string;
  booking_id: number;
  created_at: string;
  preferred_time_slots: GroomerPendingTimeSlotOut[];
  time_options?: GroomerPendingTimeSlotOut[];
  owner_name: string;
  pet_name: string;
  pet_breed: string;
  pet_avatar: string;
  service_name: string;
  service_address: string;
  price: string;
}

export type GroomerPendingInvitationListOut =
  | UnknownPageOut<GroomerPendingInvitationOut>
  | GroomerPendingInvitationOut[];
export type InvitationDecisionOut = UnknownObjectOut;
export type GroomerCheckUpOut = UnknownObjectOut;
export type GroomerCompleteServiceOut = UnknownObjectOut;
export type GroomerTerminateServiceOut = UnknownObjectOut;
export type GroomerEarningsSummaryOut = UnknownObjectOut;
export type GroomerEarningTransactionOut = UnknownObjectOut;
export type GroomerEarningTransactionListOut =
  | UnknownPageOut<GroomerEarningTransactionOut>
  | GroomerEarningTransactionOut[];
export type GroomerCashOutOut = UnknownObjectOut;
export type GroomerScheduleOut =
  | UnknownPageOut<UnknownObjectOut>
  | UnknownObjectOut[];
export interface GroomerScheduleNearestConflictOut {
  ok: boolean;
  should_warn: boolean;
  threshold_minutes: number;
  nearest_booking_id: number | null;
  nearest_scheduled_time: string | null;
  nearest_scheduled_time_display: string;
  gap_minutes: number | null;
  message: string;
}
export type GroomerHistoryOut =
  | UnknownPageOut<UnknownObjectOut>
  | UnknownObjectOut[];
export type GroomerMyWorkOut = UnknownObjectOut;
export type GroomerMyWorkCalendarOut = UnknownObjectOut;
export type GroomerMyWorkScheduleOut = UnknownObjectOut;
export type GroomerHistoryDetailOut = UnknownObjectOut;

/**
 * 美容师确认预约
 */
export async function groomerConfirmBooking(
  bookingId: number,
  confirm: boolean = true
): Promise<OkOut> {
  const response = await http.post<OkOut>(
    `/api/bookings/${bookingId}/groomer_confirm`,
    { confirm } satisfies GroomerConfirmIn
  );
  return response.data;
}

/**
 * 客户确认美容师建议的时间
 */
export async function clientConfirmBookingTime(
  bookingId: number,
  data: ClientInvitationDecisionIn | boolean = true
): Promise<OkOut> {
  const payload = typeof data === "boolean" ? { accept: data } : data;
  const response = await http.post<OkOut>(
    `/api/bookings/${bookingId}/client_confirm_time`,
    payload
  );
  return response.data;
}

/**
 * 创建附加服务请求
 */
export async function createAddOnRequest(
  bookingId: number,
  amount: number,
  description: string = ""
): Promise<AddOnRequestOut> {
  const response = await http.post<AddOnRequestOut>(
    `/api/bookings/${bookingId}/addon_request`,
    { amount, description } satisfies AddOnRequestIn
  );
  return response.data;
}

/**
 * 创建评价
 */
export async function createReview(
  bookingId: number,
  data: ReviewCreateIn
): Promise<ReviewCreatedOut> {
  const response = await http.post<ReviewCreatedOut>(
    `/api/bookings/${bookingId}/review`,
    data
  );
  return response.data;
}

export async function createPetOwnerComplaint(
  bookingId: number,
  content: string
): Promise<{ ok: boolean; complaint_id: number }> {
  const response = await http.post<{ ok: boolean; complaint_id: number }>(
    `/api/bookings/${bookingId}/complaint`,
    { content }
  );
  return response.data;
}

/**
 * 更新评价
 */
export async function updateReview(
  bookingId: number,
  data: ReviewCreateIn
): Promise<ReviewCreatedOut> {
  const response = await http.patch<ReviewCreatedOut>(
    `/api/bookings/${bookingId}/review`,
    data
  );
  return response.data;
}

/**
 * 签到
 */
export async function checkInBooking(bookingId: number): Promise<OkOut> {
  const response = await http.post<OkOut>(
    `/api/bookings/${bookingId}/check_in`,
    undefined
  );
  return response.data;
}

/**
 * 签退
 */
export async function checkOutBooking(bookingId: number): Promise<CheckOutOut> {
  const response = await http.post<CheckOutOut>(
    `/api/bookings/${bookingId}/check_out`,
    undefined
  );
  return response.data;
}

/**
 * 客户决定附加服务
 */
export async function clientDecideAddOn(
  bookingId: number,
  requestId: number,
  approve: boolean = true
): Promise<CheckOutOut> {
  const response = await http.post<CheckOutOut>(
    `/api/bookings/${bookingId}/addon_request/${requestId}/client_decide`,
    { approve } satisfies AddOnDecisionIn
  );
  return response.data;
}

/**
 * 取消预约
 */
export async function getCancelQuote(
  bookingId: number
): Promise<CancelQuoteOut> {
  const response = await http.get<CancelQuoteOut>(
    `/api/bookings/${bookingId}/cancel_quote`
  );
  return response.data;
}

export async function cancelBooking(
  bookingId: number,
  reason: string = ""
): Promise<OkOut> {
  const response = await http.post<OkOut>(`/api/bookings/${bookingId}/cancel`, {
    reason,
  } satisfies CancelBookingIn);
  return response.data;
}

/**
 * 获取美容师资料
 */
export async function getGroomerProfile(): Promise<GroomerProfileOut> {
  const response = await http.get<GroomerProfileOut>("/api/groomers/profile");
  return response.data;
}

/**
 * 更新美容师资料
 */
export async function updateGroomerProfile(
  data: GroomerProfileUpdateIn
): Promise<GroomerProfileOut> {
  const response = await http.patch<GroomerProfileOut>(
    "/api/groomers/profile",
    data
  );
  return response.data;
}

/**
 * 获取美容师打款摘要
 */
export async function getGroomerPayoutSummary(): Promise<GroomerPayoutSummaryOut> {
  const response = await http.get<GroomerPayoutSummaryOut>(
    "/api/groomers/payout"
  );
  return response.data;
}

/**
 * 创建美容师打款 onboarding link
 */
export async function createGroomerPayoutOnboardingLink(): Promise<GroomerPayoutLinkOut> {
  const response = await http.post<GroomerPayoutLinkOut>(
    "/api/groomers/payout/onboarding_link",
    undefined
  );
  return response.data;
}

/**
 * 创建美容师打款登录 link
 */
export async function createGroomerPayoutLoginLink(): Promise<GroomerPayoutLinkOut> {
  const response = await http.post<GroomerPayoutLinkOut>(
    "/api/groomers/payout/login_link",
    undefined
  );
  return response.data;
}

/**
 * 获取美容师表现数据
 */
export async function getGroomerPerformance(): Promise<GroomerPerformanceOut> {
  const response = await http.get<GroomerPerformanceOut>(
    "/api/groomers/performance"
  );
  return response.data;
}

/**
 * 回复评价
 */
export async function replyGroomerReview(
  reviewId: number,
  data: ReviewReplyIn | string
): Promise<OkOut> {
  const payload = typeof data === "string" ? { reply: data } : data;
  const response = await http.post<OkOut>(
    `/api/groomers/reviews/${reviewId}/reply`,
    payload
  );
  return response.data;
}

/**
 * 举报评价
 */
export async function reportGroomerReview(
  reviewId: number,
  data: ReviewReportIn
): Promise<OkOut> {
  const formData = new FormData();
  formData.append("why", data.why);
  if (data.evidenceFile) formData.append("evidence", data.evidenceFile);

  const response = await http.post<OkOut>(
    `/api/groomers/reviews/${reviewId}/report`,
    formData
  );
  return response.data;
}

export async function submitGroomerTechnicalSkillUpdate(
  data: TechnicalSkillUpdateIn
): Promise<TechnicalSkillUpdateOut> {
  const response = await http.post<TechnicalSkillUpdateOut>(
    "/api/groomers/performance/technical-skill-update",
    data
  );
  return response.data;
}

/**
 * 获取美容师仪表盘摘要
 */
export async function getGroomerDashboardSummary(): Promise<GroomerDashboardSummaryOut> {
  const queryParams = new URLSearchParams({
    local_now: formatLocalDateTimeForApi(),
    local_offset_minutes: String(getLocalOffsetMinutes()),
  });
  const response = await http.get<GroomerDashboardSummaryOut>(
    `/api/groomers/dashboard/summary?${queryParams.toString()}`
  );
  return response.data;
}

/**
 * 获取美容师当前服务中的预约
 */
export async function getGroomerCurrentBooking(): Promise<GroomerCurrentBookingOut> {
  const queryParams = new URLSearchParams({
    local_now: formatLocalDateTimeForApi(),
    local_offset_minutes: String(getLocalOffsetMinutes()),
  });
  const response = await http.get<GroomerCurrentBookingOut>(
    `/api/groomers/dashboard/current_booking?${queryParams.toString()}`
  );
  return response.data;
}

/**
 * 获取美容师订单详情
 */
export async function getGroomerBookingDetail(
  bookingId: number
): Promise<GroomerBookingDetailOut> {
  const response = await http.get<GroomerBookingDetailOut>(
    `/api/groomers/bookings/${bookingId}`
  );
  return response.data;
}

/**
 * 获取待处理预约邀请
 */
export async function getGroomerPendingBookingInvitations(
  params?: GroomerPendingBookingsIn
): Promise<GroomerPendingInvitationListOut> {
  const queryParams = new URLSearchParams();
  if (params?.page) queryParams.append("page", String(params.page));
  if (params?.page_size)
    queryParams.append("page_size", String(params.page_size));

  const url = `/api/groomers/bookings/pending${queryParams.toString() ? `?${queryParams.toString()}` : ""}`;
  const response = await http.get<GroomerPendingInvitationListOut>(url);
  return response.data;
}

export async function getGroomerServiceAreas(): Promise<
  GroomerServiceAreaOut[]
> {
  const response = await http.get<GroomerServiceAreaOut[]>(
    "/api/groomers/service_areas"
  );
  return response.data;
}

export async function saveGroomerServiceAreas(
  data: GroomerServiceAreaManageIn
): Promise<OkOut> {
  const response = await http.put<OkOut>("/api/groomers/service_areas", data);
  return response.data;
}

/**
 * 处理预约邀请
 */
export async function decideGroomerInvitation(
  invitationId: number,
  data: InvitationDecisionIn
): Promise<InvitationDecisionOut> {
  const response = await http.post<InvitationDecisionOut>(
    `/api/groomers/bookings/invitations/${invitationId}/decision`,
    data
  );
  return response.data;
}

/**
 * 开始前往服务地点
 */
export async function startGroomerTravel(bookingId: number): Promise<OkOut> {
  const queryParams = new URLSearchParams({
    local_now: formatLocalDateTimeForApi(),
  });
  const response = await http.post<OkOut>(
    `/api/groomers/bookings/${bookingId}/start_travel?${queryParams.toString()}`,
    undefined
  );
  return response.data;
}

/**
 * 取消前往服务地点
 */
export async function cancelGroomerTravel(bookingId: number): Promise<OkOut> {
  const response = await http.post<OkOut>(
    `/api/groomers/bookings/${bookingId}/cancel_travel`,
    undefined
  );
  return response.data;
}

/**
 * 美容师取消预约
 */
export async function cancelGroomerBooking(
  bookingId: number,
  data: GroomerCancelBookingIn = {}
): Promise<OkOut> {
  const payload: GroomerCancelBookingPayloadIn = {
    reason: data.reason ?? "",
    description: data.description ?? "",
    intervention_required: Boolean(data.interventionRequired),
  };

  const requestData = data.evidenceFile
    ? (() => {
        const formData = new FormData();
        formData.append("payload", JSON.stringify(payload));
        formData.append("evidence", data.evidenceFile);
        return formData;
      })()
    : payload;

  const response = await http.post<OkOut>(
    `/api/groomers/bookings/${bookingId}/cancel`,
    requestData
  );
  return response.data;
}

/**
 * 美容师签到（portal）
 */
export async function groomerPortalCheckIn(bookingId: number): Promise<OkOut> {
  const response = await http.post<OkOut>(
    `/api/groomers/bookings/${bookingId}/check_in`,
    undefined
  );
  return response.data;
}

/**
 * 提交 check-up
 */
export async function submitGroomerCheckUp(
  bookingId: number,
  data: GroomerCheckUpIn
): Promise<GroomerCheckUpOut> {
  const response = await http.post<GroomerCheckUpOut>(
    `/api/groomers/bookings/${bookingId}/check_up`,
    data
  );
  return response.data;
}

/**
 * 合并提交 check-up 并创建补款支付
 */
export async function submitGroomerCheckUpCheckout(
  bookingId: number,
  data: GroomerCheckUpCheckoutIn
): Promise<GroomerCheckUpCheckoutOut> {
  const response = await http.post<GroomerCheckUpCheckoutOut>(
    `/api/groomers/bookings/${bookingId}/check_up/checkout`,
    data
  );
  return response.data;
}

export async function uploadGroomerCheckUpPhoto(
  bookingId: number,
  file: File,
  onProgress?: (progress: number) => void
): Promise<GroomerCheckUpPhotoUploadOut> {
  return uploadFileWithProgress(
    `/api/groomers/bookings/${bookingId}/check_up/upload_photo`,
    file,
    onProgress
  ) as Promise<GroomerCheckUpPhotoUploadOut>;
}

export async function getCheckInObservation(
  bookingId: number
): Promise<CheckInObservationOut> {
  const response = await http.get<CheckInObservationOut>(
    `/api/groomers/bookings/${bookingId}/check_in_observation`
  );
  return response.data;
}

export async function saveCheckInObservation(
  bookingId: number,
  arrivalNote: string
): Promise<CheckInObservationOut> {
  const response = await http.put<CheckInObservationOut>(
    `/api/groomers/bookings/${bookingId}/check_in_observation`,
    { arrival_note: arrivalNote }
  );
  return response.data;
}

export async function uploadCheckInObservationPhoto(
  bookingId: number,
  file: File,
  onProgress?: (progress: number) => void
): Promise<CheckInObservationPhotoOut> {
  return uploadFileWithProgress(
    `/api/groomers/bookings/${bookingId}/check_in_observation/photos`,
    file,
    onProgress
  ) as Promise<CheckInObservationPhotoOut>;
}

export async function deleteCheckInObservationPhoto(
  bookingId: number,
  photoId: number
): Promise<OkOut> {
  const response = await http.delete<OkOut>(
    `/api/groomers/bookings/${bookingId}/check_in_observation/photos/${photoId}`
  );
  return response.data;
}

export async function getPhotoHealthInspection(
  bookingId: number
): Promise<PhotoHealthInspectionLookupOut> {
  const response = await http.get<PhotoHealthInspectionLookupOut>(
    `/api/groomers/bookings/${bookingId}/photo_health_inspection`
  );
  return response.data;
}

export async function startPhotoHealthInspection(
  bookingId: number
): Promise<PhotoHealthInspectionOut> {
  const response = await http.post<PhotoHealthInspectionOut>(
    `/api/groomers/bookings/${bookingId}/photo_health_inspection`
  );
  return response.data;
}

export async function savePhotoHealthInspectionProgress(
  bookingId: number,
  data: {
    current_step: number;
    observation_tags: string[];
    current_note: string;
    handover_note: string;
    overall_professional_impression:
      | ""
      | "grade_a"
      | "grade_b"
      | "grade_c"
      | "grade_d";
    step6_phase: "impression" | "notes";
  }
): Promise<PhotoHealthInspectionOut> {
  const response = await http.put<PhotoHealthInspectionOut>(
    `/api/groomers/bookings/${bookingId}/photo_health_inspection`,
    data
  );
  return response.data;
}

export async function uploadInspectionPhoto(
  bookingId: number,
  area: InspectionArea,
  file: File,
  idempotencyKey: string,
  onProgress?: (progress: number) => void
): Promise<InspectionPhotoOut> {
  return uploadFileWithProgress<InspectionPhotoOut>(
    `/api/groomers/bookings/${bookingId}/photo_health_inspection/photos`,
    file,
    onProgress,
    { area },
    { "X-Idempotency-Key": idempotencyKey }
  );
}

export async function updateInspectionPhoto(
  bookingId: number,
  photoId: number,
  data: {
    classification: InspectionPhotoClassification;
    finding_hints: string[];
    description: string;
  }
): Promise<InspectionPhotoOut> {
  const response = await http.put<InspectionPhotoOut>(
    `/api/groomers/bookings/${bookingId}/photo_health_inspection/photos/${photoId}`,
    data
  );
  return response.data;
}

export async function deleteInspectionPhoto(
  bookingId: number,
  photoId: number
): Promise<OkOut> {
  const response = await http.delete<OkOut>(
    `/api/groomers/bookings/${bookingId}/photo_health_inspection/photos/${photoId}`
  );
  return response.data;
}

export async function getInspectionPetNotes(bookingId: number): Promise<{
  internal_service_instruction: string;
  notes: GroomerPetNoteOut[];
}> {
  const response = await http.get<{
    internal_service_instruction: string;
    notes: GroomerPetNoteOut[];
  }>(`/api/groomers/bookings/${bookingId}/photo_health_inspection/pet_notes`);
  return response.data;
}

export async function submitPhotoHealthInspection(
  bookingId: number,
  data: {
    photos: Array<{
      id: number;
      classification: InspectionPhotoClassification | null;
      finding_hints: string[];
    }>;
    observation_tags: string[];
    current_note: string;
    handover_note: string;
    overall_professional_impression: PhotoHealthInspectionOut["overall_professional_impression"];
  }
): Promise<{ job_id: number; status: string; reused: boolean }> {
  const response = await http.post<{
    job_id: number;
    status: string;
    reused: boolean;
  }>(
    `/api/groomers/bookings/${bookingId}/photo_health_inspection/submit`,
    data
  );
  return response.data;
}

export async function getPhotoHealthAnalysis(
  bookingId: number
): Promise<PhotoHealthAnalysisOut> {
  const response = await http.get<PhotoHealthAnalysisOut>(
    `/api/groomers/bookings/${bookingId}/photo_health_inspection/analysis`
  );
  return response.data;
}

export async function retryPhotoHealthAnalysis(
  bookingId: number
): Promise<PhotoHealthAnalysisOut> {
  const response = await http.post<PhotoHealthAnalysisOut>(
    `/api/groomers/bookings/${bookingId}/photo_health_inspection/analysis/retry`
  );
  return response.data;
}

export async function getPhotoHealthReportDraft(
  bookingId: number
): Promise<PhotoHealthReportDraftOut> {
  const response = await http.get<PhotoHealthReportDraftOut>(
    `/api/groomers/bookings/${bookingId}/photo_health_report/draft`
  );
  return response.data;
}

export async function getPublishedPhotoHealthReport(
  bookingId: number
): Promise<PhotoHealthReportDraftOut> {
  const response = await http.get<PhotoHealthReportDraftOut>(
    `/api/groomers/bookings/${bookingId}/photo_health_report/published`
  );
  return response.data;
}

export async function updatePhotoHealthReportInsights(
  bookingId: number,
  groomerInsights: string
): Promise<PhotoHealthReportDraftOut> {
  const response = await http.put<PhotoHealthReportDraftOut>(
    `/api/groomers/bookings/${bookingId}/photo_health_report/draft/insights`,
    {
      groomer_insights: groomerInsights,
    }
  );
  return response.data;
}

export async function fetchAuthenticatedBlob(
  url: string,
  signal?: AbortSignal
): Promise<Blob> {
  const authToken = await getAuthToken();
  const cacheKey = await getHealthReportPdfCacheKey(url, authToken);
  if (cacheKey) {
    const cachedBlob = await getCachedHealthReportPdf(cacheKey);
    if (cachedBlob) return cachedBlob;
  }

  const response = await http.get<Blob>(url, signal ? { signal } : undefined);
  if (cacheKey) await cacheHealthReportPdf(cacheKey, response.data);
  return response.data;
}

export async function publishPhotoHealthReport(bookingId: number): Promise<{
  status?: "preparing";
  report_id?: number;
  grade?: string;
  reused?: boolean;
}> {
  const response = await http.post<{
    status?: "preparing";
    report_id?: number;
    grade?: string;
    reused?: boolean;
  }>(`/api/groomers/bookings/${bookingId}/photo_health_report/publish`);
  return response.data;
}

export interface VaccinationRecordOut {
  label: string;
  last: string;
  due: string | null;
  cycle: string | null;
}

export async function listPetVaccinationRecords(
  petId: number,
  signal: AbortSignal,
): Promise<VaccinationRecordOut[]> {
  const response = await http.get<VaccinationRecordOut[]>(
    `/api/pets/${petId}/vaccination_records`,
    { signal },
  );
  return response.data;
}

export async function listPetHealthReports(
  petId: number
): Promise<PublishedPetHealthReportOut[]> {
  const response = await http.get<{ reports: PublishedPetHealthReportOut[] }>(
    `/api/pets/${petId}/health_reports`
  );
  return response.data.reports;
}

export async function getPetHealthReportPdf(
  petId: number,
  reportId: number,
  signal?: AbortSignal
): Promise<Blob> {
  return fetchAuthenticatedBlob(
    `/api/pets/${petId}/health_reports/${reportId}/pdf`,
    signal
  );
}

/**
 * 开始 grooming
 */
export async function startGroomerGrooming(bookingId: number): Promise<OkOut> {
  const response = await http.post<OkOut>(
    `/api/groomers/bookings/${bookingId}/start_grooming`,
    undefined
  );
  return response.data;
}

/**
 * 完成服务
 */
export async function completeGroomerService(
  bookingId: number
): Promise<GroomerCompleteServiceOut> {
  const response = await http.post<GroomerCompleteServiceOut>(
    `/api/groomers/bookings/${bookingId}/complete_service`,
    undefined
  );
  return response.data;
}

/**
 * 终止服务
 */
export async function terminateGroomerService(
  bookingId: number,
  data: TerminateServiceIn
): Promise<GroomerTerminateServiceOut> {
  const response = await http.post<GroomerTerminateServiceOut>(
    `/api/groomers/bookings/${bookingId}/terminate_service`,
    data
  );
  return response.data;
}

/**
 * 提交健康报告
 */
export async function submitGroomerHealthReport(
  bookingId: number,
  data: HealthReportIn
): Promise<OkOut> {
  const response = await http.post<OkOut>(
    `/api/groomers/bookings/${bookingId}/health_report`,
    data
  );
  return response.data;
}

/**
 * 获取收入摘要
 */
export async function getGroomerEarningsSummary(
  params?: GroomerEarningsSummaryIn
): Promise<GroomerEarningsSummaryOut> {
  const queryParams = new URLSearchParams();
  if (params?.date_from) queryParams.append("date_from", params.date_from);
  if (params?.date_to) queryParams.append("date_to", params.date_to);

  const url = `/api/groomers/earnings/summary${queryParams.toString() ? `?${queryParams.toString()}` : ""}`;
  const response = await http.get<GroomerEarningsSummaryOut>(url);
  return response.data;
}

/**
 * 获取收入流水
 */
export async function getGroomerEarningTransactions(
  params?: GroomerEarningTransactionsIn
): Promise<GroomerEarningTransactionListOut> {
  const queryParams = new URLSearchParams();
  if (params?.page) queryParams.append("page", String(params.page));
  if (params?.page_size)
    queryParams.append("page_size", String(params.page_size));

  const url = `/api/groomers/earnings/transactions${queryParams.toString() ? `?${queryParams.toString()}` : ""}`;
  const response = await http.get<GroomerEarningTransactionListOut>(url);
  return response.data;
}

/**
 * 发起提现
 */
export async function groomerCashOut(
  data: CashOutIn
): Promise<GroomerCashOutOut> {
  const response = await http.post<GroomerCashOutOut>(
    "/api/groomers/earnings/cash_out",
    data
  );
  return response.data;
}

/**
 * 获取排班
 */
export async function getGroomerSchedule(
  params: GroomerScheduleIn
): Promise<GroomerScheduleOut> {
  const queryParams = new URLSearchParams();
  queryParams.append("service_date", params.service_date);
  if (params.page) queryParams.append("page", String(params.page));
  if (params.page_size)
    queryParams.append("page_size", String(params.page_size));

  const response = await http.get<GroomerScheduleOut>(
    `/api/groomers/schedule?${queryParams.toString()}`
  );
  return response.data;
}

/**
 * 校验美容师输入时间附近是否已有日程
 */
export async function getGroomerScheduleNearestConflict(
  params: GroomerScheduleNearestConflictIn
): Promise<GroomerScheduleNearestConflictOut> {
  const queryParams = new URLSearchParams();
  queryParams.append("datetime_local", params.datetime_local);
  if (params.exclude_booking_id)
    queryParams.append("exclude_booking_id", String(params.exclude_booking_id));

  const response = await http.get<GroomerScheduleNearestConflictOut>(
    `/api/groomers/schedule/nearest_conflict?${queryParams.toString()}`
  );
  return response.data;
}

/**
 * 获取历史记录
 */
export async function getGroomerHistory(
  params?: GroomerHistoryIn
): Promise<GroomerHistoryOut> {
  const queryParams = new URLSearchParams();
  if (params?.pet_name) queryParams.append("pet_name", params.pet_name);
  if (params?.date_from) queryParams.append("date_from", params.date_from);
  if (params?.date_to) queryParams.append("date_to", params.date_to);
  if (params?.page) queryParams.append("page", String(params.page));
  if (params?.page_size)
    queryParams.append("page_size", String(params.page_size));

  const url = `/api/groomers/history${queryParams.toString() ? `?${queryParams.toString()}` : ""}`;
  const response = await http.get<GroomerHistoryOut>(url);
  return response.data;
}

/**
 * 获取 My Work 汇总（当前月日历 + schedule sections）
 */
export async function getGroomerMyWork(): Promise<GroomerMyWorkOut> {
  const response = await http.get<GroomerMyWorkOut>("/api/groomers/my_work");
  return response.data;
}

/**
 * 获取 My Work 当月日历计数
 */
export async function getGroomerMyWorkCalendar(): Promise<GroomerMyWorkCalendarOut> {
  const response = await http.get<GroomerMyWorkCalendarOut>(
    "/api/groomers/my_work/calendar"
  );
  return response.data;
}

/**
 * 获取 My Work schedule sections
 */
export async function getGroomerMyWorkSchedule(): Promise<GroomerMyWorkScheduleOut> {
  const response = await http.get<GroomerMyWorkScheduleOut>(
    "/api/groomers/my_work/schedule"
  );
  return response.data;
}

/**
 * 获取历史记录详情
 */
export async function getGroomerHistoryDetail(
  historyDetailRef: number | string
): Promise<GroomerHistoryDetailOut> {
  const baseUrl =
    typeof historyDetailRef === "string" &&
    historyDetailRef.startsWith("/api/groomers/history/")
      ? historyDetailRef
      : `/api/groomers/history/${historyDetailRef}`;
  const separator = baseUrl.includes("?") ? "&" : "?";
  const url = `${baseUrl}${separator}local_offset_minutes=${encodeURIComponent(String(getLocalOffsetMinutes()))}`;
  const response = await http.get<GroomerHistoryDetailOut>(url);
  return response.data;
}

// ==================== 支付管理 API ====================

export interface PaymentIntentOut {
  client_secret: string;
  payment_id: number;
}

export interface PaymentSessionOut {
  url?: string | null;
  session_id?: string | null;
  payment_id: number;
  status?: string | null;
  booking_status?: string | null;
}

export function getPaymentSessionRedirectUrl(
  session: PaymentSessionOut
): string | null {
  try {
    if (!session.url) return null;
    const parsedUrl = new URL(session.url);
    return parsedUrl.protocol === "http:" || parsedUrl.protocol === "https:"
      ? parsedUrl.href
      : null;
  } catch {
    return null;
  }
}

export interface PaymentMethodOut {
  id: string;
  is_default: boolean;
  method_type?: string | null;
  brand?: string | null;
  last4?: string | null;
  exp_month?: number | null;
  exp_year?: number | null;
  funding?: string | null;
  country?: string | null;
  billing_name?: string | null;
  created_at: string;
}

export interface RecentPaymentCardOut {
  brand: string;
  last4: string;
}

export interface PaymentMethodPageOut {
  total: number;
  page: number;
  page_size: number;
  items: PaymentMethodOut[];
  recent_cards?: RecentPaymentCardOut[];
  saved_methods_unavailable?: boolean;
}

/**
 * 创建押金支付意图
 */
export async function createDepositIntent(
  bookingId: number
): Promise<PaymentIntentOut> {
  const response = await http.post<PaymentIntentOut>(
    `/api/payments/payments/create_deposit_intent?booking_id=${bookingId}`,
    undefined
  );
  return response.data;
}

export function getDepositMinimumErrorMessage(error: unknown): string | undefined {
  if (!(error instanceof HttpError) || error.status !== 422) return;
  const data = error.data as { code?: unknown } | null | undefined;
  return data?.code === "deposit_below_minimum" ? error.message : undefined;
}

/**
 * 创建押金支付会话（Stripe Checkout）
 */
export async function createDepositSession(
  bookingId: number,
  choosePaymentMethod = false
): Promise<PaymentSessionOut> {
  const query = new URLSearchParams({ booking_id: String(bookingId) });
  if (choosePaymentMethod) query.set("choose_payment_method", "true");
  const response = await http.post<PaymentSessionOut>(
    `/api/payments/payments/create_deposit_session?${query}`,
    undefined
  );
  return response.data;
}

/**
 * 创建小费支付会话（Stripe Checkout）
 */
export async function createTipSession(
  bookingId: number,
  amount: number | string
): Promise<PaymentSessionOut | { status: string; tip_decision: string; payment_id: number | null }> {
  const response = await http.post<PaymentSessionOut | { status: string; tip_decision: string; payment_id: number | null }>(
    "/api/payments/payments/create_tip_session",
    { booking_id: bookingId, amount }
  );
  return response.data;
}

export interface TipPaymentStatusOut {
  status: "available" | "open" | "verification_required" | "succeeded";
}

export async function getTipPaymentStatus(bookingId: number): Promise<TipPaymentStatusOut> {
  const response = await http.get<TipPaymentStatusOut>(
    `/api/payments/payments/tip_status?booking_id=${bookingId}`
  );
  return response.data;
}

/**
 * 获取支付方式列表（分页）
 */
export async function getPaymentMethods(params?: {
  page?: number;
  page_size?: number;
}): Promise<PaymentMethodPageOut> {
  const queryParams = new URLSearchParams();
  if (params?.page) queryParams.append("page", String(params.page));
  if (params?.page_size)
    queryParams.append("page_size", String(params.page_size));

  const url = `/api/payments/payment_methods${queryParams.toString() ? "?" + queryParams.toString() : ""}`;
  const response = await http.get<PaymentMethodPageOut>(url);
  return response.data;
}

export async function createPaymentMethodPortal(): Promise<{ url: string }> {
  const response = await http.post<{ url: string }>("/api/payments/payment_methods/portal");
  return response.data;
}

// ==================== 访客相关 API ====================

export interface GuestStartOut {
  guest_id: string;
  expires_at: string;
}

export interface UpgradeGuestIn {
  guest_id: string;
  email: string;
  password: string;
}

/**
 * 访客开始（创建访客会话）
 */
export async function guestStart(
  email?: string | null
): Promise<GuestStartOut> {
  const queryParams = new URLSearchParams();
  if (email) queryParams.append("email", email);

  const response = await http.post<GuestStartOut>(
    `/api/auth/guest/start${queryParams.toString() ? "?" + queryParams.toString() : ""}`,
    undefined,
    { skipAuth: true }
  );
  return response.data;
}

/**
 * 升级访客账户为正式账户
 */
export async function upgradeGuest(data: UpgradeGuestIn): Promise<TokenOut> {
  const response = await http.post<TokenOut>("/api/auth/guest/upgrade", data, {
    skipAuth: true,
  });

  // 自动保存 token（加密存储）
  await setAuthToken(response.data.access);
  await setRefreshToken(response.data.refresh);

  return response.data;
}

// ==================== 社交账号关联 API ====================

export interface SocialIn {
  provider: string;
  provider_account_id: string;
  email?: string | null;
  raw_info?: Record<string, unknown>;
}

/**
 * 关联社交账号（需要认证）
 */
export async function linkSocial(data: SocialIn): Promise<OkOut> {
  const response = await http.post<OkOut>("/api/auth/social/link", data);
  return response.data;
}

// ==================== 公共 API ====================

export interface FeedbackIn {
  name: string;
  email: string;
  message: string;
}

export interface FeedbackOut {
  id: number;
  name: string;
  email: string;
  message: string;
  created_at: string;
}

/**
 * 提交反馈
 */
export async function submitFeedback(data: FeedbackIn): Promise<FeedbackOut> {
  const response = await http.post<FeedbackOut>("/api/public/feedback", data, {
    skipAuth: true,
  });
  return response.data;
}

// ==================== 门店访问（Store Visit）API ====================

export interface StoreVisitOut {
  id: number;
  visit_token?: string;
  status: string;
  pet_id: number;
  pet_name: string;
  store_name: string;
  store_address: string;
  store_email: string;
  observations: Record<string, unknown>;
  overall_note: string;
  handover_note: string;
  overall_professional_impression: "" | "grade_a" | "grade_b" | "grade_c" | "grade_d";
  analysis_status: "not_started" | "pending" | "running" | "succeeded" | "failed";
  analysis_error_code?: "provider_not_configured" | "provider_auth_failed" | "provider_unavailable" | "provider_rate_limited" | "analysis_failed" | null;
  analysis_results: Record<string, { status: string; description: string }>;
  analysis_summary: string;
  partner_claimed: boolean;
  submitted_at?: string | null;
  created_at: string;
  photos: StoreVisitPhotoOut[];
}

export interface StoreVisitCreateIn {
  pet_id: number;
}

export interface PartnerProfileOut {
  id: number;
  partner_type: "salon" | "independent_groomer" | "veterinary" | "daycare" | "boarding" | "training" | "pet_retail" | "activity" | "other_service";
  business_name: string;
  contact_email: string;
  address: string;
  created_at: string;
  invite_code?: string;
  referral_points_awarded?: boolean;
}

export interface PartnerProfileCreateIn {
  partner_type: Exclude<PartnerProfileOut["partner_type"], "independent_groomer">;
  business_name: string;
  contact_email: string;
  address?: string;
  store_visit_token?: string;
  store_visit_claim_token?: string;
  partner_invite_code?: string;
  owner_invite_code?: string;
}

export interface PointsLedgerEntryOut {
  id: number;
  event_type: "partner_referral" | string;
  points_delta: number;
  description: string;
  partner_name?: string | null;
  created_at: string;
}

export interface PointsBalanceOut {
  balance: number;
  items: PointsLedgerEntryOut[];
  name?: string;
  redemption_anchor?: { points: number; discount_amount: string; currency: string };
}

export interface StoreVisitUpdateIn {
  store_name?: string | null;
  store_address?: string | null;
  store_email?: string | null;
  observations?: Record<string, unknown>;
  overall_note?: string;
}

export interface StoreVisitPhotoOut {
  id: number;
  area: string;
  url: string;
  original_filename: string;
  source_mime_type?: string;
  size_bytes?: number;
  classification: InspectionPhotoClassification | null;
  finding_hints: string[];
  description?: string;
  created_at?: string;
}

export interface StoreVisitSubmitIn {
  observations: Record<string, string>;
  overall_note: string;
  handover_note: string;
  overall_professional_impression: "grade_a" | "grade_b" | "grade_c" | "grade_d";
  observation_tags: string[];
  photos: Array<{
    id: number;
    classification: InspectionPhotoClassification;
    finding_hints: string[];
    description: string;
  }>;
}

/**
 * 宠物主人为一只宠物创建短期门店访问码
 */
export async function createStoreVisit(
  data: StoreVisitCreateIn
): Promise<StoreVisitOut> {
  const response = await http.post<StoreVisitOut>(
    "/api/store-visits",
    data
  );
  return response.data;
}

/**
 * 获取门店访问记录
 */
export async function getStoreVisit(
  visitToken: string
): Promise<StoreVisitOut> {
  const response = await http.get<StoreVisitOut>(
    `/api/store-visits/${visitToken}`,
    { skipAuth: true }
  );
  return response.data;
}

export async function sendStoreVisitPartnerInvite(visitToken: string): Promise<{ sent: boolean; email: string; expires_in_days: number }> {
  const response = await http.post<{ sent: boolean; email: string; expires_in_days: number }>(
    `/api/store-visits/${visitToken}/partner-invite`,
    {},
    { skipAuth: true }
  );
  return response.data;
}

export async function getMyPartnerProfile(): Promise<PartnerProfileOut> {
  const response = await http.get<PartnerProfileOut>("/api/partners/me");
  return response.data;
}

export async function createOrUpdatePartnerProfile(
  data: PartnerProfileCreateIn
): Promise<PartnerProfileOut> {
  const response = await http.post<PartnerProfileOut>("/api/partners/me", data);
  return response.data;
}

export async function updateIndependentGroomerPartnerProfile(data: {
  business_name: string;
  contact_email: string;
  address?: string;
}): Promise<PartnerProfileOut> {
  const response = await http.post<PartnerProfileOut>("/api/partners/me/groomer", data);
  return response.data;
}

export async function claimStoreVisitAsPartner(visitToken: string): Promise<{ ok: boolean; partner: PartnerProfileOut }> {
  const response = await http.post<{ ok: boolean; partner: PartnerProfileOut }>(
    `/api/partners/me/claim/${visitToken}`,
    {}
  );
  return response.data;
}

export async function getMyPoints(): Promise<PointsBalanceOut> {
  const response = await http.get<PointsBalanceOut>("/api/rewards/points");
  return response.data;
}

export interface ReferralProgressItemOut {
  id: string;
  kind: "pet_parent" | "pet_service" | "partner_pet_parent" | "partner_service";
  title: string;
  status: "pending" | "rewarded" | "expired";
  reward: string;
  created_at: string;
}

export async function getMyReferralProgress(): Promise<{ items: ReferralProgressItemOut[] }> {
  const response = await http.get<{ items: ReferralProgressItemOut[] }>("/api/promotions/invite/progress");
  return response.data;
}

export interface PartnerBoostBalanceOut {
  balance: number;
  name: string;
  unit: string;
  checkout_enabled: boolean;
  packs: Array<{ id: number; name: string; credits: number; price: string; currency: string }>;
  items: Array<{ id: number; event_type: string; credits_delta: number; description: string; created_at: string }>;
}

export async function getPartnerBoostBalance(): Promise<PartnerBoostBalanceOut> {
  const response = await http.get<PartnerBoostBalanceOut>("/api/rewards/partner-boost");
  return response.data;
}

export async function createPartnerBoostPurchase(packId: number, idempotencyKey: string): Promise<{ purchase_id: number; url?: string; status: string }> {
  const response = await http.post<{ purchase_id: number; url?: string; status: string }>("/api/rewards/partner-boost/purchases", {
    pack_id: packId,
    idempotency_key: idempotencyKey,
  });
  return response.data;
}

export async function getPartnerBoostPurchase(purchaseId: number): Promise<{ id: number; status: string; credits: number; pack_name: string }> {
  const response = await http.get<{ id: number; status: string; credits: number; pack_name: string }>(`/api/rewards/partner-boost/purchases/${purchaseId}`);
  return response.data;
}

export interface PartnerWorkspaceOut {
  partner: PartnerProfileOut;
  page: number;
  page_size: number;
  total_reports: number;
  has_more: boolean;
  customers: Array<{
    owner_id: number;
    owner_name: string;
    owner_email: string;
    pets: Array<{
      id: number;
      name: string;
      pet_type: string;
      breed: string;
      birthday: string | null;
      gender: string;
      weight_value: string | null;
      weight_unit: string;
      medical_history: null | {
        current_medications: Record<string, string>;
        allergies: string[];
        conditions: string[];
        surgery_history: string[];
        care_restrictions: string;
        shared_at: string | null;
        medical_visits: Array<{
          visit_date: string;
          reason: string;
          observed_signs: string;
          clinic_findings: string;
          treatment: string;
          follow_up: string;
        }>;
      };
      visits: Array<{
        id: number;
        visit_date: string;
        store_name: string;
        overall_professional_impression: string;
        observations: Record<string, unknown>;
        overall_note: string;
        handover_note: string;
        analysis_status: string;
        analysis_summary: string;
        photos: Array<{ area: string; url: string; description: string }>;
      }>;
    }>;
  }>;
}

export interface PetCareSharingOut {
  pet_id: number;
  pet_name: string;
  partners: Array<{
    partner_id: number;
    business_name: string;
    shared: boolean;
    updated_at: string | null;
  }>;
}

export async function getPetCareSharing(petId: number): Promise<PetCareSharingOut> {
  const response = await http.get<PetCareSharingOut>(`/api/partners/pets/${petId}/care-sharing`);
  return response.data;
}

export async function updatePetCareSharing(petId: number, partnerId: number, allowMedicalHistory: boolean): Promise<{ pet_id: number; partner_id: number; shared: boolean; updated_at: string }> {
  const response = await http.put<{ pet_id: number; partner_id: number; shared: boolean; updated_at: string }>(`/api/partners/pets/${petId}/care-sharing/${partnerId}`, {
    allow_medical_history: allowMedicalHistory,
  });
  return response.data;
}

export async function getPartnerWorkspace(search = "", page = 1, pageSize = 25): Promise<PartnerWorkspaceOut> {
  const params = new URLSearchParams({ page: String(page), page_size: String(pageSize) });
  if (search) params.set("search", search);
  const query = `?${params.toString()}`;
  const response = await http.get<PartnerWorkspaceOut>(`/api/partners/workspace${query}`);
  return response.data;
}

export interface LocalOfferOut {
  id: number;
  partner_id: number;
  partner_name: string;
  image_url?: string | null;
  title: string;
  description: string;
  category: string;
  discount_label: string;
  minimum_spend: string | null;
  points_cost: number;
  region: string;
  pet_types: string[];
  pet_breeds: string[];
  pet_sizes: string[];
  pet_life_stages: string[];
  claim_limit?: number | null;
  remaining_claims?: number | null;
  starts_at: string | null;
  ends_at: string | null;
  status: "draft" | "pending_review" | "live" | "paused" | "rejected" | "ended";
  moderation_note?: string;
  promoted: boolean;
  created_at: string;
  metrics?: { unique_reach: number; claims: number; redemptions: number; boost_credits_spent: number };
}

export interface OwnerOfferPreferencesOut {
  preferred_categories: string[];
}

export interface PartnerOfferCreateIn {
  title: string;
  description?: string;
  category: string;
  discount_label: string;
  minimum_spend?: number | null;
  points_cost: number;
  region?: string;
  pet_types?: string[];
  pet_breeds?: string[];
  pet_sizes?: string[];
  pet_life_stages?: string[];
  claim_limit?: number | null;
  starts_at?: string | null;
  ends_at?: string | null;
  status: "draft" | "live" | "paused" | "ended";
  promoted: boolean;
}

export async function getPartnerOffers(): Promise<{ boost_balance: number; items: LocalOfferOut[] }> {
  const response = await http.get<{ boost_balance: number; items: LocalOfferOut[] }>("/api/local-offers/partner");
  return response.data;
}

export async function createPartnerOffer(data: PartnerOfferCreateIn): Promise<LocalOfferOut> {
  const response = await http.post<LocalOfferOut>("/api/local-offers/partner", data);
  return response.data;
}

export async function uploadPartnerOfferImage(offerId: number, file: File): Promise<LocalOfferOut> {
  return uploadFileWithProgress<LocalOfferOut>(`/api/local-offers/partner/${offerId}/image`, file);
}

export async function updatePartnerOffer(offerId: number, data: PartnerOfferCreateIn): Promise<LocalOfferOut> {
  const response = await http.put<LocalOfferOut>(`/api/local-offers/partner/${offerId}`, data);
  return response.data;
}

export async function redeemPartnerOfferCode(code: string): Promise<PartnerOfferClaimOut> {
  const response = await http.post<PartnerOfferClaimOut>(`/api/local-offers/partner/claims/${encodeURIComponent(code)}/redeem`, {});
  return response.data;
}

export interface PartnerOfferClaimOut {
  id: number;
  offer_id: number;
  pet_id: number | null;
  offer_title: string;
  partner_name: string;
  discount_label: string;
  minimum_spend: string | null;
  points_charged: number;
  claim_code: string;
  status: "active" | "redeemed" | "expired";
  claimed_at: string;
  expires_at: string;
  redeemed_at: string | null;
}

export async function getLocalOffers(petType?: string, petId?: number): Promise<{ items: LocalOfferOut[] }> {
  const params = new URLSearchParams();
  if (petType) params.set("pet_type", petType.toLowerCase());
  if (petId) params.set("pet_id", String(petId));
  const queryString = params.toString();
  const query = queryString ? `?${queryString}` : "";
  const response = await http.get<{ items: LocalOfferOut[] }>(`/api/local-offers${query}`);
  return response.data;
}

export async function getOwnerOfferPreferences(): Promise<OwnerOfferPreferencesOut> {
  const response = await http.get<OwnerOfferPreferencesOut>("/api/local-offers/preferences");
  return response.data;
}

export async function updateOwnerOfferPreferences(preferredCategories: string[]): Promise<OwnerOfferPreferencesOut> {
  const response = await http.put<OwnerOfferPreferencesOut>("/api/local-offers/preferences", {
    preferred_categories: preferredCategories,
  });
  return response.data;
}

export async function recordLocalOfferReach(offerId: number, petId?: number): Promise<{ counted: boolean; charged_credit?: boolean; reason?: string }> {
  const response = await http.post<{ counted: boolean; charged_credit?: boolean; reason?: string }>(`/api/local-offers/${offerId}/reach`, { pet_id: petId ?? null });
  return response.data;
}

export async function claimLocalOffer(offerId: number, petId?: number): Promise<PartnerOfferClaimOut> {
  const response = await http.post<PartnerOfferClaimOut>(`/api/local-offers/${offerId}/claim`, { pet_id: petId ?? null });
  return response.data;
}

export async function getMyOfferClaims(): Promise<{ items: PartnerOfferClaimOut[] }> {
  const response = await http.get<{ items: PartnerOfferClaimOut[] }>("/api/local-offers/my-claims");
  return response.data;
}

export interface MedicalVisitIn {
  visit_date: string;
  reason: string;
  clinic_name?: string;
  observed_signs?: string;
  clinic_findings?: string;
  treatment?: string;
  follow_up?: string;
  cost_amount?: number | null;
  idempotency_key?: string;
}

export interface MedicalVisitOut extends MedicalVisitIn {
  id: number;
  pet_id: number;
  pet_name: string;
  summary: string;
  documents: Array<{ id: number; filename: string; content_type: string; size_bytes: number }>;
  created_at: string;
}

export async function createMedicalVisit(petId: number, data: MedicalVisitIn): Promise<MedicalVisitOut> {
  const response = await http.post<MedicalVisitOut>(`/api/medical/pets/${petId}/visits`, data);
  return response.data;
}

export async function getMedicalVisits(petId: number, page = 1): Promise<{ pet_id: number; total: number; page: number; page_size: number; has_more: boolean; items: MedicalVisitOut[] }> {
  const response = await http.get<{ pet_id: number; total: number; page: number; page_size: number; has_more: boolean; items: MedicalVisitOut[] }>(`/api/medical/pets/${petId}/visits?page=${page}`);
  return response.data;
}

export async function uploadMedicalVisitDocument(visitId: number, file: File): Promise<{ id: number; filename: string; content_type: string; size_bytes: number }> {
  return uploadFileWithProgress(`/api/medical/visits/${visitId}/documents`, file);
}

export async function downloadMedicalVisitDocument(documentId: number, filename: string): Promise<void> {
  const response = await http.get<Blob>(`/api/medical/documents/${documentId}`);
  const url = URL.createObjectURL(response.data);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export async function deleteMedicalVisitDocument(documentId: number): Promise<void> {
  await http.delete(`/api/medical/documents/${documentId}`);
}

/**
 * 更新门店信息
 */
export async function updateStoreVisit(
  visitToken: string,
  data: StoreVisitUpdateIn
): Promise<StoreVisitOut> {
  const response = await http.put<StoreVisitOut>(
    `/api/store-visits/${visitToken}`,
    data,
    { skipAuth: true }
  );
  return response.data;
}

/**
 * 上传门店体检照片
 */
export async function uploadStoreVisitPhoto(
  visitToken: string,
  area: string,
  file: File,
  onProgress?: (progress: number) => void
): Promise<StoreVisitPhotoOut> {
  return uploadFileWithProgress<StoreVisitPhotoOut>(
    `/api/store-visits/${visitToken}/photos`,
    file,
    onProgress,
    { area },
    undefined,
    true
  );
}

export async function updateStoreVisitPhoto(
  visitToken: string,
  photoId: number,
  data: {
    classification: InspectionPhotoClassification;
    finding_hints: string[];
    description: string;
  }
): Promise<StoreVisitPhotoOut> {
  const response = await http.put<StoreVisitPhotoOut>(
    `/api/store-visits/${visitToken}/photos/${photoId}`,
    data,
    { skipAuth: true }
  );
  return response.data;
}

/**
 * 删除门店体检照片
 */
export async function deleteStoreVisitPhoto(
  visitToken: string,
  photoId: number
): Promise<{ ok: boolean }> {
  const response = await http.delete<{ ok: boolean }>(
    `/api/store-visits/${visitToken}/photos/${photoId}`,
    { skipAuth: true }
  );
  return response.data;
}

/**
 * 列出门店体检照片
 */
export async function listStoreVisitPhotos(
  visitToken: string
): Promise<StoreVisitPhotoOut[]> {
  const response = await http.get<StoreVisitPhotoOut[]>(
    `/api/store-visits/${visitToken}/photos`,
    { skipAuth: true }
  );
  return response.data;
}

/**
 * 提交门店交付报告
 */
export async function submitStoreVisit(
  visitToken: string,
  data: StoreVisitSubmitIn
): Promise<{ success: boolean; message: string; visit_id: number }> {
  const response = await http.post<{ success: boolean; message: string; visit_id: number }>(
    `/api/store-visits/${visitToken}/submit`,
    data,
    { skipAuth: true }
  );
  return response.data;
}

export async function retryStoreVisitAnalysis(
  visitToken: string
): Promise<{ status: string; queued: boolean }> {
  const response = await http.post<{ status: string; queued: boolean }>(
    `/api/store-visits/${visitToken}/analysis/retry`,
    {},
    { skipAuth: true }
  );
  return response.data;
}

/** Owner-only report history for the currently selected pet. */
export async function listMyStoreVisits(petId: number): Promise<StoreVisitOut[]> {
  const response = await http.get<StoreVisitOut[]>(
    `/api/store-visits/mine?pet_id=${encodeURIComponent(petId)}`
  );
  return response.data;
}

// 兼容旧 storeCheckIn 引用（已废弃，保留占位类型）
export interface StoreCheckInIn {
  patient_id: string;
  pet_id?: number | null;
  groomer_email?: string | null;
  store_name?: string | null;
}
export interface StoreCheckInOut {
  booking_id: number;
  check_in_url: string;
  temp_token?: string | null;
}

// ==================== Pet Companion daily care + spending ====================

export async function getCompanionChatCapability(): Promise<{ enabled: boolean }> {
  const response = await http.get<{ enabled: boolean }>("/api/companion/chat/capability");
  return response.data;
}

export async function sendCompanionChat(params: {
  petId: number;
  messages: Array<{ role: "user" | "assistant"; content: string }>;
  externalAiConsent: boolean;
}): Promise<{ reply: string; saved: false }> {
  const response = await http.post<{ reply: string; saved: false }>("/api/companion/chat", {
    pet_id: params.petId,
    messages: params.messages,
    external_ai_consent: params.externalAiConsent,
  });
  return response.data;
}

export interface PetDailyLogOut {
  id: number;
  pet_id: number;
  log_date: string;
  appetite_status: "normal" | "changed";
  appetite_details: string;
  mood_status: "good" | "different";
  mood_details: string;
  stool_status: "normal" | "changed";
  stool_details: string;
  activity_minutes: number | null;
  activity_distance_km: number | string | null;
  water_note: string;
  medication_note: string;
  notes: string;
  updated_at: string;
}

export interface PetDailyHistoryOut {
  pet_id: number;
  start_date: string;
  end_date: string;
  total: number;
  page: number;
  page_size: number;
  has_more: boolean;
  summary: {
    log_count: number;
    appetite_change_count: number;
    mood_change_count: number;
    stool_change_count: number;
    medication_note_count: number;
    activity_minutes_total: number;
    activity_distance_km_total: number | string;
  };
  items: PetDailyLogOut[];
}

export interface PetCareSummaryOut {
  id: number;
  pet_id: number;
  pet_name: string;
  start_date: string;
  end_date: string;
  summary: string;
  summary_type: "owner_record_summary";
  generated_at: string;
  last_grooming_date: string | null;
  source_counts: {
    daily_check_ins: number;
    medical_visits: number;
    grooming_visits: number;
    pet_spending_records: number;
    appetite_changes: number;
    stool_changes: number;
    mood_changes: number;
    medication_days: number;
  };
}

export type PetSpendingCategory =
  | "food"
  | "grooming"
  | "medical"
  | "supplies"
  | "daycare_training"
  | "other";

export interface PetSpendOut {
  id: number;
  pet_id: number | null;
  spend_date: string;
  category: PetSpendingCategory;
  amount: number | string;
  currency: string;
  merchant: string;
  description: string;
  receipt_url: string | null;
}

export interface PetSpendCreateIn {
  spend_date: string;
  category: PetSpendingCategory;
  amount: number;
  idempotency_key?: string;
  pet_id?: number | null;
  merchant?: string;
  description?: string;
}

export interface PetSpendingSummaryOut {
  month: string;
  total_amount: number | string;
  category_totals: Array<{
    category: PetSpendingCategory;
    amount: number | string;
    count: number;
  }>;
  items: PetSpendOut[];
  has_more: boolean;
}

export type PetSupplyCategory = "food" | "medication" | "supplies";

export interface PetSupplyItemOut {
  id: number;
  pet_id: number | null;
  pet_name: string | null;
  name: string;
  category: PetSupplyCategory;
  quantity: number | string;
  unit: string;
  low_stock_at: number | string;
  remind_when_low: boolean;
  is_low: boolean;
  updated_at: string;
}

export interface PetSupplyItemIn {
  name: string;
  category: PetSupplyCategory;
  quantity: number;
  unit: string;
  low_stock_at: number;
  pet_id: number | null;
  remind_when_low: boolean;
}

export async function getPetDailyLog(petId: number, logDate: string): Promise<PetDailyLogOut | null> {
  const query = new URLSearchParams({ log_date: logDate });
  const response = await http.get<{ log: PetDailyLogOut | null }>(
    `/api/companion/pets/${petId}/daily?${query.toString()}`
  );
  return response.data.log;
}

export async function savePetDailyLog(
  petId: number,
  data: Omit<PetDailyLogOut, "id" | "pet_id" | "updated_at">
): Promise<PetDailyLogOut> {
  const response = await http.put<PetDailyLogOut>(`/api/companion/pets/${petId}/daily`, data);
  return response.data;
}

export type PetCareGoalKey = "daily_routine" | "activity" | "feeding" | "coat_care" | "spending" | "vet_follow_up";

export interface PetCareGoalsOut {
  pet_id: number;
  goal_keys: PetCareGoalKey[];
  notes: string;
  updated_at: string | null;
}

export async function getPetCareGoals(petId: number): Promise<PetCareGoalsOut> {
  const response = await http.get<PetCareGoalsOut>(`/api/companion/pets/${petId}/care-goals`);
  return response.data;
}

export async function savePetCareGoals(petId: number, data: Pick<PetCareGoalsOut, "goal_keys" | "notes">): Promise<PetCareGoalsOut> {
  const response = await http.put<PetCareGoalsOut>(`/api/companion/pets/${petId}/care-goals`, data);
  return response.data;
}

export async function getPetDailyHistory(params: {
  petId: number;
  startDate: string;
  endDate: string;
  page?: number;
  pageSize?: number;
}): Promise<PetDailyHistoryOut> {
  const query = new URLSearchParams({ start_date: params.startDate, end_date: params.endDate });
  if (params.page) query.set("page", String(params.page));
  if (params.pageSize) query.set("page_size", String(params.pageSize));
  const response = await http.get<PetDailyHistoryOut>(
    `/api/companion/pets/${params.petId}/daily/history?${query.toString()}`
  );
  return response.data;
}

export async function getPetCareSummary(petId: number, endDate?: string | null): Promise<PetCareSummaryOut> {
  const query = endDate ? `?end_date=${encodeURIComponent(endDate)}` : "";
  const response = await http.get<PetCareSummaryOut>(`/api/companion/pets/${petId}/care-summary${query}`);
  return response.data;
}

export async function getPetSpending(params: {
  month: string;
  petId?: number | null;
}): Promise<PetSpendingSummaryOut> {
  const query = new URLSearchParams({ month: params.month });
  if (params.petId) query.set("pet_id", String(params.petId));
  const response = await http.get<PetSpendingSummaryOut>(`/api/companion/spending?${query.toString()}`);
  return response.data;
}

export async function createPetSpend(data: PetSpendCreateIn): Promise<PetSpendOut> {
  const response = await http.post<PetSpendOut>("/api/companion/spending", data);
  return response.data;
}

export async function uploadPetSpendReceipt(spendId: number, file: File): Promise<{ receipt_url: string }> {
  return uploadFileWithProgress<{ receipt_url: string }>(
    `/api/companion/spending/${spendId}/receipt`,
    file
  );
}

export async function deletePetSpendReceipt(spendId: number): Promise<void> {
  await http.delete(`/api/companion/spending/${spendId}/receipt`);
}

export async function extractPetSpendReceipt(file: File, externalAiConsent: boolean): Promise<{
  merchant: string;
  description: string;
  amount: string | null;
  currency: string | null;
  spend_date: string | null;
  category: PetSpendingCategory;
}> {
  if (!externalAiConsent) throw new Error("Confirm receipt photo processing before sending it to AI.");
  const form = new FormData();
  form.append("file", file);
  const response = await http.post<{
    merchant: string;
    description: string;
    amount: string | null;
    currency: string | null;
    spend_date: string | null;
    category: PetSpendingCategory;
  }>("/api/companion/spending/receipt/extract?external_ai_consent=true", form);
  return response.data;
}

export async function deletePetSpend(spendId: number): Promise<{ ok: boolean }> {
  const response = await http.delete<{ ok: boolean }>(`/api/companion/spending/${spendId}`);
  return response.data;
}

export async function getPetSupplyItems(): Promise<PetSupplyItemOut[]> {
  const response = await http.get<{ items: PetSupplyItemOut[] }>("/api/companion/supplies");
  return response.data.items;
}

export async function createPetSupplyItem(data: PetSupplyItemIn): Promise<PetSupplyItemOut> {
  const response = await http.post<PetSupplyItemOut>("/api/companion/supplies", data);
  return response.data;
}

export async function updatePetSupplyItem(itemId: number, data: Partial<PetSupplyItemIn>): Promise<PetSupplyItemOut> {
  const response = await http.patch<PetSupplyItemOut>(`/api/companion/supplies/${itemId}`, data);
  return response.data;
}

export async function archivePetSupplyItem(itemId: number): Promise<{ ok: boolean }> {
  const response = await http.delete<{ ok: boolean }>(`/api/companion/supplies/${itemId}`);
  return response.data;
}
