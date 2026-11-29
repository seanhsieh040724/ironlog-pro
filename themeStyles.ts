/**
 * IronLog Pro - Light Mode 視覺樣式定義
 * 用於統一管理全頁面的配色與基礎組件樣式
 */

export const lightTheme = {
  bg: '#FFFFFF',      // 純白底
  text: '#1D1D1F',    // 質感黑字
  card: '#F5F5F7',    // 淺灰卡片
  accent: '#CCFF00',  // 霓虹綠按鈕/進度色
  accentText: '#3F6212', // WCAG AA 可讀深萊姆綠（白底對比度 > 7:1）
  muted: '#6E6E73',   // 次要文字/圖示色
  border: 'rgba(0, 0, 0, 0.06)' // 淺色邊框
};

// 基礎容器樣式
export const ContainerStyle = {
  backgroundColor: lightTheme.bg,
  color: lightTheme.text,
  height: '100%',
  width: '100%',
  fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", "SF Pro", "PingFang TC", "PingFang SC", "Helvetica Neue", Helvetica, Arial, sans-serif'
};

// 運動卡片/容器樣式
export const CardStyle = {
  backgroundColor: lightTheme.card,
  borderRadius: '28px',
  border: `1px solid ${lightTheme.border}`,
  padding: '1.5rem',
  boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)'
};

// 文字基礎樣式
export const TextStyle = {
  color: lightTheme.text,
  fontWeight: '800',
  textTransform: 'uppercase' as const
};

// 強調色文字樣式（高對比深綠）
export const AccentTextStyle = {
  color: '#3F6212',
  fontWeight: '800'
};

// 輸入框基礎樣式
export const InputStyle = {
  backgroundColor: 'rgba(0, 0, 0, 0.03)',
  borderRadius: '16px',
  border: `1px solid ${lightTheme.border}`,
  color: lightTheme.text,
  padding: '12px 16px',
  outline: 'none'
};

// 霓虹綠主按鈕樣式
export const AccentButtonStyle = {
  backgroundColor: lightTheme.accent,
  color: '#000000',
  borderRadius: '20px',
  fontWeight: '900',
  textTransform: 'uppercase' as const,
  boxShadow: '0 10px 15px -3px rgba(204, 255, 0, 0.1)'
};

// 黑色操作按鈕樣式
export const ActionButtonStyle = {
  backgroundColor: '#000000',
  color: '#FFFFFF',
  borderRadius: '20px',
  fontWeight: '900',
  textTransform: 'uppercase' as const
};
