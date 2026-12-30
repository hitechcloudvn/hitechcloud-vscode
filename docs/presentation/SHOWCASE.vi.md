<p align="center"><img src="images/banner-vi.png" alt="HiTechCloud cho Visual Studio Code"></p>

# Showcase: HiTechCloud cho Visual Studio Code

[English](SHOWCASE.md) · **Tiếng Việt** · [Về README](../../README.vi.md)

Xem tài khoản, gọi User API và cho Copilot truy cập ngay trong trình soạn thảo.

Tải về: [PowerPoint](hitechcloud-vscode-vi.pptx) · [PDF](hitechcloud-vscode-vi.pdf)

## Tài khoản và mã trong một cửa sổ

| Trước đây | Với dự án này |
| --- | --- |
| Nhảy qua lại giữa trang quản trị và trình soạn thảo | Sáu mục xem trong Activity Bar |
| Sửa mcp.json thì Copilot mới kết nối được | Cài tiện ích xong là VS Code hiện sẵn máy chủ |
| Tra cú pháp gọi API cho từng ngôn ngữ | Snippet cho curl, JS, Python, Go và PHP |

## Tiện ích làm được gì

<img src="images/features-vi.png" alt="Mục xem tài khoản; Gọi API; MCP cho Copilot; SecretStorage; Snippet; Hai ngôn ngữ">

## Năm phút đầu tiên

<img src="images/flow-vi.png" alt="Cài đặt → Đăng nhập → Xem → Dùng Copilot">

## Tiện ích gồm những phần nào

| Thành phần | Nhiệm vụ |
| --- | --- |
| src/ | Mã TypeScript: client API, mục xem, lệnh và provider MCP |
| snippets/ | Snippet cho năm ngôn ngữ và cấu hình JSON |
| l10n/, package.nls.*.json | Văn bản tiếng Anh và tiếng Việt |
| Walkthrough | Bắt đầu với HiTechCloud ở trang Welcome |

## Cài và đăng nhập

1. Tải tệp .vsix và cài
2. Tạo token cá nhân trên my.hitechcloud.vn
3. Chạy HiTechCloud: Đăng nhập bằng token cá nhân
4. Mở mục HiTechCloud

```bash
code --install-extension hitechcloud-0.1.0.vsix

# other editors built on VS Code
cursor --install-extension hitechcloud-0.1.0.vsix
codium --install-extension hitechcloud-0.1.0.vsix

# Command Palette
#   HiTechCloud: Sign in with personal token
#   HiTechCloud: Call API...
```

## Điều cần biết

- **Chưa có trên marketplace.** Cài tệp .vsix trong lúc chờ VS Marketplace và Open VSX
- **Trình soạn thảo khác có thể thiếu MCP.** Bản fork không có API provider thì thêm máy chủ trong cấu hình riêng
- **VS Code từ 1.101.** Đây là phiên bản tối thiểu mà tiện ích khai báo

## Xem trước bài giới thiệu

[<img src="images/deck-vi.png" alt="Xem trước bài giới thiệu">](hitechcloud-vscode-vi.pdf)
