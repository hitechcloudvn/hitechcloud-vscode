<p align="center"><img src="docs/presentation/images/banner-vi.png" alt="HiTechCloud cho Visual Studio Code: Xem tài khoản, gọi User API và cho Copilot truy cập ngay trong trình soạn thảo"></p>

# HiTechCloud cho Visual Studio Code

[English](README.md) · **Tiếng Việt**

Làm việc với tài khoản HiTechCloud mà không cần rời trình soạn thảo: dịch vụ, tên miền, vùng DNS, hoá đơn, phiếu hỗ trợ ở Activity Bar, gọi mọi endpoint User API từ Command Palette, và máy chủ MCP HiTechCloud đăng ký sẵn cho GitHub Copilot ở chế độ agent. Xem thêm [tài liệu](https://developers.hitechcloud.vn/vscode), [User API](https://developers.hitechcloud.vn/user-api) và [hướng dẫn kết nối MCP](https://developers.hitechcloud.vn/ket-noi-mcp).

**Showcase**: [tính năng, luồng xử lý, thành phần](docs/presentation/SHOWCASE.vi.md) · **Bài giới thiệu**: [PowerPoint](docs/presentation/hitechcloud-vscode-vi.pptx), [PDF](docs/presentation/hitechcloud-vscode-vi.pdf)

<p align="center"><img src="docs/presentation/images/features-vi.png" alt="Tiện ích làm được gì: Mục xem tài khoản; Gọi API; MCP cho Copilot; SecretStorage; Snippet; Hai ngôn ngữ"></p>

## Cách hoạt động

<p align="center"><img src="docs/presentation/images/flow-vi.png" alt="Cài đặt → Đăng nhập → Xem → Dùng Copilot"></p>

## Tính năng

| Nhóm | Nội dung |
| --- | --- |
| Đăng nhập | Token cá nhân (`hbuat_…`, khuyên dùng) hoặc email/mật khẩu, tự làm mới token, hỏi mã 2FA khi máy chủ yêu cầu. Thông tin đăng nhập chỉ lưu trong VS Code SecretStorage (kho khoá của hệ điều hành). |
| Activity Bar | **Tài khoản** (tên, email, tín dụng), **Dịch vụ**, **Tên miền** (nút “Xem nameserver”), **DNS** (vùng và bản ghi; thêm/xoá có hộp xác nhận), **Hoá đơn** và **Phiếu hỗ trợ** (mở trên my.hitechcloud.vn). |
| Gọi API… | Chọn phương thức, đường dẫn, nhập JSON, xem kết quả trong trình soạn thảo JSON. Yêu cầu ghi luôn hỏi xác nhận. |
| MCP | Đăng ký `https://mcp.hitechcloud.vn/mcp` với VS Code bằng contribution chính thức `mcpServerDefinitionProviders`. VS Code tự xử lý OAuth 2.1; tuỳ chọn gửi token cá nhân thay thế. Có lệnh thêm vào `.vscode/mcp.json` và sao chép cấu hình cho Cursor, Claude, Windsurf. |
| Snippet | `hitechcloud-…` cho curl, fetch (JS/TS), Python, Go, PHP, cấu hình MCP JSON và HiTechCloud AI Gateway (kiểu OpenAI, `https://ai-hub.hitechcloud.vn/gateway/v1`). |
| Walkthrough | **Bắt đầu với HiTechCloud** trong trang Welcome. |
| Ngôn ngữ | Tiếng Anh và tiếng Việt (theo ngôn ngữ hiển thị của VS Code). |

## Cài đặt

Từ bản phát hành:

```bash
code --install-extension hitechcloud-0.1.0.vsix
```

Tải tệp `.vsix` ở [GitHub Releases](https://github.com/hitechcloudvn/hitechcloud-vscode/releases). Bản trên Marketplace (publisher `hitechcloud`, id `hitechcloud.hitechcloud`) sẽ có sau.

### Cursor, Devin Desktop (Windsurf), VSCodium, Kiro và các trình soạn thảo tương thích VS Code

Cùng một tệp `.vsix` chạy được trên trình soạn thảo dựa trên VS Code 1.101 trở lên. Các trình này cài tiện ích từ
[Open VSX](https://open-vsx.org) thay vì Visual Studio Marketplace; mục `hitechcloud.hitechcloud` sẽ có ở đó khi bản
phát hành đầu tiên được đăng bằng token Open VSX. Trong lúc chờ, cài `.vsix` từ
[GitHub Releases](https://github.com/hitechcloudvn/hitechcloud-vscode/releases):

| Trình soạn thảo | Cài `.vsix` |
|---|---|
| Cursor (Grok Build) | Khung Extensions → `…` → **Install from VSIX…**, hoặc `cursor --install-extension hitechcloud-0.1.0.vsix` |
| Devin Desktop (trước là Windsurf) | Khung Extensions → `…` → **Install from VSIX…** (bản Windsurf cũ: `windsurf --install-extension hitechcloud-0.1.0.vsix`) |
| VSCodium | `codium --install-extension hitechcloud-0.1.0.vsix` |
| Kiro | Khung Extensions → `…` → **Install from VSIX…** |

Các khung xem, đăng nhập và **Call API** hoạt động như nhau. Việc tự đăng ký MCP dùng một API của VS Code mà bản fork
có thể chưa có; khi đó tiện ích tự bỏ qua. Hãy thêm máy chủ vào cấu hình MCP của chính trình soạn thảo: chạy
**HiTechCloud: Copy MCP config for Cursor/Claude/Windsurf**, hoặc dùng plugin riêng
[hitechcloud-cursor](https://github.com/hitechcloudvn/hitechcloud-cursor) và
[hitechcloud-windsurf](https://github.com/hitechcloudvn/hitechcloud-windsurf).

## Bắt đầu

1. Tạo token cá nhân ở [my.hitechcloud.vn](https://my.hitechcloud.vn) → **API & MCP**, chọn phạm vi và thời hạn.
2. Mở Command Palette, chạy **HiTechCloud: Sign in with personal token** và dán token.
3. Mở khung **HiTechCloud** trên Activity Bar.

> **Lưu ý địa chỉ API.** Môi trường mặc định là `production` (`https://api.hitechcloud.vn/api`); `ote` (`https://ote.hitechcloud.vn/api`) là sandbox dữ liệu mẫu. Địa chỉ cũ `https://my.hitechcloud.vn/api` đã đóng với bên ngoài và chuyển hướng 308 sang production; `legacy` được giữ làm bí danh của `production`.

## Cài đặt (settings)

| Thiết lập | Mặc định | Mô tả |
| --- | --- | --- |
| `hitechcloud.environment` | `production` | `production` = `https://api.hitechcloud.vn/api`, `ote` = `https://ote.hitechcloud.vn/api` (sandbox), `legacy` = `https://api.hitechcloud.vn/api`. |
| `hitechcloud.apiUrl` | trống | Ghi đè địa chỉ gốc. Thứ tự ưu tiên: thiết lập này, rồi `HITECHCLOUD_API_URL`, rồi môi trường. |
| `hitechcloud.mcp.enabled` | `true` | Đăng ký máy chủ MCP HiTechCloud với VS Code. |
| `hitechcloud.mcp.usePersonalToken` | `false` | Gửi token cá nhân đã lưu làm header `Authorization` cho MCP thay cho OAuth. |
| `hitechcloud.mcp.url` | `https://mcp.hitechcloud.vn/mcp` | Địa chỉ máy chủ MCP. |

Sandbox OTE dùng tài khoản demo công khai `demo@ote.hitechcloud.vn` / `ote-demo-2026` khi đã mở.

## Lệnh

| Lệnh | Mô tả |
| --- | --- |
| HiTechCloud: Sign in with personal token | Lưu token `hbuat_…`. |
| HiTechCloud: Sign in with email/password | Đăng nhập JWT; hỏi mã 2FA khi máy chủ yêu cầu. |
| HiTechCloud: Sign out | Xoá thông tin đăng nhập (và thu hồi phiên JWT). |
| HiTechCloud: Refresh | Tải lại mọi khung. |
| HiTechCloud: Call API… | Gửi yêu cầu User API bất kỳ. |
| HiTechCloud: Add MCP server to workspace (.vscode/mcp.json) | Thêm máy chủ MCP (không bao giờ ghi token). |
| HiTechCloud: Copy MCP config for Cursor/Claude/Windsurf | Sao chép cấu hình dán sẵn. |

## MCP cho trợ lý AI

Sau khi cài, máy chủ MCP **HiTechCloud** xuất hiện trong danh sách MCP của VS Code. Trong Copilot Chat (chế độ agent), khởi động máy chủ và đăng nhập HiTechCloud ID; chọn phạm vi (ví dụ `services:read`, `dns:manage`) ở màn đồng ý. Thao tác tốn tiền, phá huỷ hoặc trả bí mật cần `confirm: true`, trợ lý phải hỏi bạn trước.

Cấu hình cho ứng dụng khác:

```json
{
  "mcpServers": {
    "hitechcloud": { "url": "https://mcp.hitechcloud.vn/mcp" }
  }
}
```

Xem [developers.hitechcloud.vn/ket-noi-mcp](https://developers.hitechcloud.vn/ket-noi-mcp) và [developers.hitechcloud.vn/mcp-khach-hang](https://developers.hitechcloud.vn/mcp-khach-hang).

## Bảo mật

* Token chỉ lưu trong SecretStorage, không ghi vào settings, tệp workspace hay log.
* `.vscode/mcp.json` do tiện ích tạo chỉ chứa địa chỉ máy chủ; OAuth do VS Code xử lý.
* Yêu cầu thay đổi dữ liệu (Gọi API với POST/PUT/PATCH/DELETE, thêm/xoá DNS) luôn có hộp xác nhận.
* Client thử lại có giới hạn khi gặp `429`/`503`, tôn trọng `Retry-After`.

## Dự án liên quan

| Kho | Mô tả |
| --- | --- |
| [hitechcloud-sdk](https://github.com/hitechcloudvn/hitechcloud-sdk) | SDK đa ngôn ngữ và tài liệu OpenAPI của User API |
| [hitechcloud-cli](https://github.com/hitechcloudvn/hitechcloud-cli) | Công cụ dòng lệnh `hitechcloud` |
| [hitechcloud-skills](https://github.com/hitechcloudvn/hitechcloud-skills) | Agent Skills và plugin Claude Code |

## Phát triển

```bash
npm ci
npm run lint && npm run typecheck && npm test
npm run build
xvfb-run -a npm run test:integration   # kiểm thử trong extension host
npx @vscode/vsce package --no-dependencies
```

Chạy thử thật lớp client, chỉ đọc (thông tin đăng nhập lấy từ biến môi trường, không in ra):

```bash
HITECHCLOUD_API_URL=https://api.hitechcloud.vn/api HITECHCLOUD_TOKEN=hbuat_… npm run smoke
```

## Giấy phép

[MIT](LICENSE)

## Tài liệu dự án

[Giấy phép](LICENSE) · [Chính sách bảo mật](SECURITY.md) · [Đóng góp](CONTRIBUTING.md) · [Quy tắc ứng xử](CODE_OF_CONDUCT.md) · [Hỗ trợ](SUPPORT.md) · [Nhật ký thay đổi](CHANGELOG.md)
