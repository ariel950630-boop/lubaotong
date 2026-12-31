import React from 'react';
import { Icon } from './Icon';

interface PrivacyPolicyViewProps {
  onBack?: () => void;
}

export const PrivacyPolicyView: React.FC<PrivacyPolicyViewProps> = ({ onBack }) => {
  const handleBack = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (onBack) {
      e.preventDefault();
      onBack();
    }
  };

  return (
    <div className="min-h-screen bg-page-bg text-on-surface py-6 px-4 sm:px-6 lg:py-10">
      <div className="max-w-2xl mx-auto flex flex-col gap-5">
        <div>
          <a
            href="/"
            onClick={handleBack}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-surface border border-outline-variant text-on-surface font-label text-[13px] font-medium hover:bg-surface-container transition-colors"
          >
            <Icon name="arrow_back" className="text-[18px]" aria-hidden="true" />
            <span>返回旅保通</span>
          </a>
        </div>

        <article className="bg-surface rounded-lg border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] p-5 sm:p-8 flex flex-col gap-6">
          <header className="flex flex-col gap-2 pb-4 border-b border-outline-variant">
            <h1 className="font-headline text-[22px] sm:text-[26px] font-bold text-on-surface leading-tight">
              旅保通 TravelCare 隱私權政策
            </h1>
            <p className="font-body text-[13px] text-on-surface-variant">
              最後更新日期：2026 年 12 月 31 日
            </p>
          </header>

          <p className="font-body text-[14px] sm:text-[15px] text-on-surface leading-relaxed">
            旅保通 TravelCare（以下簡稱「本 App」）是東吳大學資訊管理學系學生的課程專題作品，用來幫助旅客查詢旅遊保險條款、管理行程，以及在旅途中整理理賠資料。本政策說明本 App 會收集哪些資料、如何使用，以及你可以怎麼管理自己的資料。
          </p>

          <section className="flex flex-col gap-4">
            <h2 className="font-title text-[17px] font-bold text-on-surface">
              一、我們收集的資料
            </h2>

            <div className="flex flex-col gap-2">
              <p className="font-body text-[14px] sm:text-[15px] font-semibold text-on-surface">
                1. 帳號資料
              </p>
              <ul className="list-disc pl-5 space-y-1.5 font-body text-[14px] sm:text-[15px] text-on-surface leading-relaxed">
                <li>使用 Google 登入時：你的 Google 帳號 email、名稱與大頭貼網址。</li>
                <li>
                  使用 Email 註冊時：你的 email。密碼由 Supabase 加密處理，本 App 開發者無法看到你的密碼。
                </li>
                <li>你在個人資料頁自行填寫的資料，例如顯示名稱、頭像、電話。</li>
              </ul>
            </div>

            <div className="flex flex-col gap-2">
              <p className="font-body text-[14px] sm:text-[15px] font-semibold text-on-surface">
                2. 你在 App 中建立的資料
              </p>
              <ul className="list-disc pl-5 space-y-1.5 font-body text-[14px] sm:text-[15px] text-on-surface leading-relaxed">
                <li>
                  行程資料：目的地、出發與回程日期、航班資訊、目前住址與位置（只有在你主動填寫或同意時才會儲存）。
                </li>
                <li>
                  你加入的保單與信用卡：信用卡<strong>只儲存發卡銀行與卡別</strong>，不會儲存任何卡號（包括末四碼）、有效期限或安全碼。
                </li>
                <li>平安回報：回報狀態（平安、不舒服、需要協助）、備註與位置。</li>
                <li>事故紀錄與理賠資料：事故類型、時間、說明，以及你上傳的照片或文件。</li>
              </ul>
            </div>

            <div className="flex flex-col gap-1.5">
              <p className="font-body text-[14px] sm:text-[15px] font-semibold text-on-surface">
                3. 健康相關資料
              </p>
              <p className="font-body text-[14px] sm:text-[15px] text-on-surface leading-relaxed">
                當你在平安回報選擇「不舒服」，或在事故紀錄中填寫就醫資訊時，可能包含健康相關資料。
                <strong>本 App 會先請你同意後才儲存這類資料</strong>，你可以隨時在設定中撤回同意。
              </p>
            </div>

            <div className="flex flex-col gap-1.5">
              <p className="font-body text-[14px] sm:text-[15px] font-semibold text-on-surface">
                4. AI 條款問答的內容
              </p>
              <p className="font-body text-[14px] sm:text-[15px] text-on-surface leading-relaxed">
                你在 AI 問答中輸入的問題，會連同相關的保險條款一起傳送給 Google Gemini 產生回答。
              </p>
            </div>

            <div className="flex flex-col gap-1.5">
              <p className="font-body text-[14px] sm:text-[15px] font-semibold text-on-surface">
                5. 登入狀態
              </p>
              <p className="font-body text-[14px] sm:text-[15px] text-on-surface leading-relaxed">
                本 App 會在你的瀏覽器中儲存登入狀態，讓你下次開啟時不用重新登入。本 App 不使用廣告追蹤或第三方分析工具。
              </p>
            </div>
          </section>

          <section className="flex flex-col gap-2.5">
            <h2 className="font-title text-[17px] font-bold text-on-surface">
              二、資料的使用方式
            </h2>
            <p className="font-body text-[14px] sm:text-[15px] text-on-surface leading-relaxed">
              我們只會把資料用在以下用途：
            </p>
            <ul className="list-disc pl-5 space-y-1.5 font-body text-[14px] sm:text-[15px] text-on-surface leading-relaxed">
              <li>提供登入、保單查詢與比較、行程管理、平安回報、理賠助手等 App 功能。</li>
              <li>讓你邀請的旅伴看到你們共享的行程與平安回報。</li>
              <li>回答你在 AI 問答中提出的問題。</li>
            </ul>
            <p className="font-body text-[14px] sm:text-[15px] text-on-surface leading-relaxed">
              我們<strong>不會販售你的資料</strong>，也不會把資料用於廣告。
            </p>
          </section>

          <section className="flex flex-col gap-2.5">
            <h2 className="font-title text-[17px] font-bold text-on-surface">
              三、誰可以看到你的資料
            </h2>
            <ul className="list-disc pl-5 space-y-1.5 font-body text-[14px] sm:text-[15px] text-on-surface leading-relaxed">
              <li>
                <strong>你自己：</strong> 你的行程、保單、平安回報與事故紀錄，只有你本人可以讀取與修改。資料庫以資料列權限（Row Level Security）控管，其他使用者無法讀取。
              </li>
              <li>
                <strong>你邀請的旅伴：</strong> 只能看到你們共享的那趟行程與相關的平安回報。
              </li>
              <li>
                <strong>本 App 管理者：</strong> 只能管理公開的保險商品資料與爬蟲紀錄，用於維護資料正確性。
              </li>
            </ul>
          </section>

          <section className="flex flex-col gap-2.5">
            <h2 className="font-title text-[17px] font-bold text-on-surface">
              四、使用的第三方服務
            </h2>
            <p className="font-body text-[14px] sm:text-[15px] text-on-surface leading-relaxed">
              本 App 使用以下服務來運作，你的資料會依各服務的條款儲存或處理：
            </p>
            <ul className="list-disc pl-5 space-y-1.5 font-body text-[14px] sm:text-[15px] text-on-surface leading-relaxed">
              <li>
                <strong>Supabase：</strong> 資料庫、帳號登入與檔案儲存。
              </li>
              <li>
                <strong>Google：</strong> Google 帳號登入，以及 Gemini AI 問答。本 App 目前使用 Gemini API 的免費方案，依 Google 的條款，送出的內容可能被 Google 用於改進其服務，因此
                <strong>請不要在 AI 問答中輸入身分證字號、病歷、帳號密碼等個人敏感資料</strong>。
              </li>
              <li>
                <strong>Render：</strong> App 網站的主機。
              </li>
            </ul>
          </section>

          <section className="flex flex-col gap-2.5">
            <h2 className="font-title text-[17px] font-bold text-on-surface">
              五、保險資料來源與 AI 回答
            </h2>
            <p className="font-body text-[14px] sm:text-[15px] text-on-surface leading-relaxed">
              本 App 的保險商品與條款資料來自財團法人保險事業發展中心公開的保險商品資料。AI 問答與保障項目整理僅供參考，
              <strong>實際保障內容與理賠結果以保險公司的保單條款與審核為準</strong>。
            </p>
          </section>

          <section className="flex flex-col gap-2.5">
            <h2 className="font-title text-[17px] font-bold text-on-surface">
              六、資料保存與刪除
            </h2>
            <ul className="list-disc pl-5 space-y-1.5 font-body text-[14px] sm:text-[15px] text-on-surface leading-relaxed">
              <li>你的資料會保存到你刪除它，或要求刪除帳號為止。</li>
              <li>你可以在 App 中自行刪除行程、保單、平安回報與事故紀錄。</li>
              <li>如果你想刪除整個帳號與所有資料，請寄信到【tinglinwu23@gmail.com】，我們會在收到後 14 天內處理。</li>
            </ul>
          </section>

          <section className="flex flex-col gap-2.5">
            <h2 className="font-title text-[17px] font-bold text-on-surface">
              七、未成年人
            </h2>
            <p className="font-body text-[14px] sm:text-[15px] text-on-surface leading-relaxed">
              本 App 的設計對象是需要旅遊保險資訊的一般旅客。未滿 18 歲的使用者，請在法定代理人同意下使用。
            </p>
          </section>

          <section className="flex flex-col gap-2.5">
            <h2 className="font-title text-[17px] font-bold text-on-surface">
              八、政策更新
            </h2>
            <p className="font-body text-[14px] sm:text-[15px] text-on-surface leading-relaxed">
              本政策如有修改，會更新本頁的「最後更新日期」。重大變更時，我們會在 App 內通知。
            </p>
          </section>

          <section className="flex flex-col gap-2.5">
            <h2 className="font-title text-[17px] font-bold text-on-surface">
              九、聯絡我們
            </h2>
            <p className="font-body text-[14px] sm:text-[15px] text-on-surface leading-relaxed">
              對本政策或你的資料有任何問題，請來信：【tinglinwu23@gmail.com】
            </p>
          </section>
        </article>
      </div>
    </div>
  );
};
