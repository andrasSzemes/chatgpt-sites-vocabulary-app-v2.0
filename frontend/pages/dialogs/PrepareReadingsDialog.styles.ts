import styled from "styled-components";

export const InventoryTable = styled.table`
  width: 100%;
  margin: clamp(14px, 3vh, 30px) 0;
  table-layout: fixed;
  border-spacing: 0;
  text-align: center;
  font-size: clamp(15px, 2.4vw, 24px);
  font-weight: 700;

  td, th {
    padding: 0;
    height: clamp(48px, 8vw, 83px);
    overflow-wrap: anywhere;
  }

  thead > tr > *, tbody > tr > * {
    border-top: 1px solid #e2e6ec;
    border-left: 1px solid #e2e6ec;
    &:last-child { border-right: 1px solid #e2e6ec; }
  }

  thead tr > * {
    background: #f2f5f8;
    color: #536176;
    font-size: clamp(13px, 2vw, 19px);
    &:first-child { width: 18%; border-top-left-radius: 18px; }
    &:last-child { border-top-right-radius: 18px; }
  }

  tbody th {
    text-align: left;
    padding-left: 2%;
    background: #f8fafc;
    color: #5c687b;
    font-size: clamp(12px, 1.65vw, 16px);
  }

  tbody tr:last-child > * {
    background: #f7f9fc;
    color: var(--blue);
    border-bottom: 1px solid #e2e6ec;
    font-size: clamp(14px, 2vw, 19px);
    &:first-child { border-bottom-left-radius: 18px; color: #5c687b; font-size: clamp(12px, 1.65vw, 16px); }
    &:last-child { border-bottom-right-radius: 18px; }
  }

  tbody td[data-empty="true"] { color: #a7b0be; }

  tfoot button {
    background: #f4f7fb;
    color: var(--blue);
    border: 1px solid #ccd5e2;
    border-radius: 50%;
    width: clamp(34px, 5vw, 40px);
    aspect-ratio: 1;
    cursor: pointer;
    font-size: clamp(15px, 1.8vw, 19px);
    font-weight: 700;
  }

  @media (max-width: 560px) {
    thead tr > *:first-child { width: max(26%, 76px); }
    tbody th { padding-left: 3px; }
    tfoot button { width: min(100%, 38px); font-size: 13px; }
  }
`;

export const RequestActions = styled.div`
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap-reverse;
  align-items: center;
  gap: 12px;

  && button { margin: 0; }

  button:first-child:not(:only-child) {
    margin-right: auto;
    border: 1px solid #e3c3c0;
    padding: 12px 18px;
    background: #f8e9e7;
    color: #984d49;
    border-radius: 999px;
    font-size: 16px;
    font-weight: 700;
    cursor: pointer;
  }

  @media (max-width: 540px) {
    && button { width: 100%; }
  }
`;
