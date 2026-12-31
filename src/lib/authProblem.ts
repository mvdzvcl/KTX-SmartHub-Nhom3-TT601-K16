export function authProblem(error: { code?: string; status?: number; message?: string }) {
  switch (error.code) {
    case 'over_email_send_rate_limit':
      return 'Hệ thống đã đạt giới hạn gửi email. Vui lòng thử lại sau hoặc liên hệ Ban quản lý.';
    case 'email_address_invalid':
    case 'email_address_not_authorized':
      return 'Máy chủ chưa chấp nhận địa chỉ này. Kiểm tra email hoặc liên hệ Ban quản lý về quyền nhận thư.';
    case 'email_not_confirmed':
      return 'Email chưa xác nhận. Hãy kiểm tra thư đến, thư rác hoặc gửi lại email xác nhận.';
    case 'captcha_failed':
      return 'Xác minh chống spam thất bại. Vui lòng xác minh lại.';
    case 'weak_password':
      return 'Mật khẩu quá yếu. Hãy dùng mật khẩu dài hơn, kết hợp chữ, số và ký tự đặc biệt.';
    case 'signup_disabled':
      return 'Hệ thống đang tạm ngừng tạo tài khoản.';
  }
  if (error.status === 429 || /rate limit/i.test(error.message ?? '')) {
    return 'Quá nhiều yêu cầu. Vui lòng đợi trước khi thử lại.';
  }
  if (/sending confirmation|sending recovery/i.test(error.message ?? '')) {
    return 'Máy chủ chưa gửi được thư. Hãy liên hệ Ban quản lý để kiểm tra cấu hình email.';
  }
  return undefined;
}
