import { BaseError, ContractFunctionRevertedError, UserRejectedRequestError } from 'viem'

export function isUserRejection(error: unknown): boolean {
  if (error instanceof BaseError) {
    if (error.walk((e) => e instanceof UserRejectedRequestError)) return true
  }
  const message = error instanceof Error ? error.message.toLowerCase() : ''
  return message.includes('user rejected') || message.includes('user denied')
}

/** Turn a viem/wagmi error into a short Vietnamese message. Never shows raw RPC dumps. */
export function describeError(error: unknown): string {
  if (isUserRejection(error)) return 'Bạn đã hủy giao dịch trong ví.'

  if (error instanceof BaseError) {
    const reverted = error.walk((e) => e instanceof ContractFunctionRevertedError)
    if (reverted instanceof ContractFunctionRevertedError) {
      const name = reverted.data?.errorName
      const args = reverted.data?.args
      switch (name) {
        case 'InvalidRecipient':
          return `Dòng ${Number(args?.[0] ?? 0) + 1} có địa chỉ nhận không hợp lệ.`
        case 'ZeroAmount':
          return `Dòng ${Number(args?.[0] ?? 0) + 1} có số tiền bằng 0.`
        case 'BatchTooLarge':
          return 'Bảng lương có quá nhiều người cho một giao dịch.'
        case 'EmptyBatch':
          return 'Bảng lương trống.'
        default:
          break
      }
      const reason = reverted.reason ?? reverted.shortMessage
      const lower = reason.toLowerCase()
      if (lower.includes('allowance')) return 'Quyền chi tiêu (approve) chưa đủ cho tổng bảng lương.'
      if (lower.includes('balance') || lower.includes('exceeds')) return 'Số dư không đủ để trả toàn bộ bảng lương.'
      if (lower.includes('blacklist') || lower.includes('blocked')) return 'Một địa chỉ nhận bị token chặn. Cả lô bị hủy, không có khoản nào được trả.'
      return `Giao dịch bị từ chối: ${reason.slice(0, 160)}. Không có khoản nào được trả.`
    }
    const lower = error.shortMessage.toLowerCase()
    if (lower.includes('insufficient funds')) return 'Không đủ USDC để trả phí gas.'
    if (lower.includes('network') || lower.includes('timeout') || lower.includes('http request failed'))
      return 'Lỗi mạng. Kiểm tra kết nối và thử lại.'
    return error.shortMessage.slice(0, 200)
  }
  return 'Có lỗi xảy ra. Vui lòng thử lại.'
}
