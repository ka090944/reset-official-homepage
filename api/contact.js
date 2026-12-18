
module.exports = async function handler(req, res) {

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({
      success: false
    });
  }

  try {

    const data = typeof req.body === "string"
      ? JSON.parse(req.body)
      : req.body;

    if (!data || typeof data !== "object" || Array.isArray(data)) {
      return res.status(400).json({
        success: false
      });
    }

    const {
      type,
      name,
      age,
      email,
      phone,
      location,
      date1,
      time1,
      date2,
      time2,
      goal,
      message,
      consent,
      website
    } = data;

    const isReborn =
      type === "RE:BORN申し込み";

    // 迷惑送信対策
    if (website) {
      return res.status(400).json({
        success: false
      });
    }

    // 基本情報の確認
    if (
      typeof name !== "string" ||
      !name.trim() ||
      name.length > 100 ||
      typeof email !== "string" ||
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      consent !== "yes" ||
      location !== "大通店"
    ) {
      return res.status(400).json({
        success: false
      });
    }

    // 申し込み種別
    const allowedTypes = [
      "体験トレーニング予約",
      "90日卒業プログラムについて",
      "通常パーソナルについて",
      "その他のお問い合わせ",
      "RE:BORN申し込み"
    ];

    if (!allowedTypes.includes(type)) {
      return res.status(400).json({
        success: false
      });
    }

    // RE:BORN専用の年齢確認
    if (isReborn) {

      const validAge =
        (
          typeof age === "number" ||
          (
            typeof age === "string" &&
            /^\d{2,3}$/.test(age)
          )
        ) &&
        Number.isInteger(Number(age)) &&
        Number(age) >= 18 &&
        Number(age) <= 120;

      if (!validAge) {
        return res.status(400).json({
          success: false,
          message: "RE:BORNは18歳以上が対象です。"
        });
      }

    }

    // 希望日時の必須確認
    if (
      (
        type === "体験トレーニング予約" ||
        isReborn
      ) &&
      (!date1 || !time1)
    ) {
      return res.status(400).json({
        success: false
      });
    }

    // 日付と時間の組み合わせ確認
    if (
      Boolean(date1) !== Boolean(time1) ||
      Boolean(date2) !== Boolean(time2)
    ) {
      return res.status(400).json({
        success: false
      });
    }

    // 入力文字数の確認
    const fields = [
      [phone, 30],
      [date1, 10],
      [time1, 5],
      [date2, 10],
      [time2, 5],
      [goal, 100],
      [message, 2000]
    ];

    if (fields.some(([value, max]) =>
      value != null &&
      (typeof value !== "string" || value.length > max)
    )) {
      return res.status(400).json({
        success: false
      });
    }

    // RE:BORN希望日時の形式確認
    if (isReborn) {

      const validDate = (value) => {

        if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
          return false;
        }

        const date = new Date(value + "T00:00:00Z");

        return (
          !Number.isNaN(date.getTime()) &&
          date.toISOString().slice(0, 10) === value
        );

      };

      const validTime = (value) =>
        /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

      const today = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Tokyo",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
      }).format(new Date());

      if (
        !validDate(date1) ||
        !validTime(time1) ||
        date1 < today ||
        (
          date2 &&
          (
            !validDate(date2) ||
            !validTime(time2) ||
            date2 < today
          )
        )
      ) {
        return res.status(400).json({
          success: false,
          message: "希望日時をご確認ください。"
        });
      }

    }

    // 環境変数の確認
    if (
      !process.env.RESEND_API_KEY ||
      !process.env.RESEND_FROM_EMAIL
    ) {
      return res.status(503).json({
        success: false
      });
    }

    // メール件名
    const mailSubject = isReborn
      ? "【RE:BORN】新規申し込み"
      : `【RESET】新規お問い合わせ｜${type}`;

    // RE:BORN専用メール本文
    const rebornMail = `
RE:BORN特設ページから
新しい申し込みが届きました。

━━━━━━━━━━━━━━━━━━
RE:BORN 新規申し込み
━━━━━━━━━━━━━━━━━━

■ お名前
${name}

■ 年齢
${Number(age)}歳

■ メールアドレス
${email}

■ 電話番号
${phone || "未入力"}

■ 希望店舗
${location}

■ 第1希望日時
${date1 || "未入力"} ${time1 || ""}

■ 第2希望日時
${date2 || "未入力"} ${time2 || ""}

■ トレーニングの目標
${goal || "未入力"}

■ その他のご相談
${message || "なし"}

■ 個人情報の取り扱い
同意済み

━━━━━━━━━━━━━━━━━━
申し込みプラン
━━━━━━━━━━━━━━━━━━

RE:BORN 特別プロジェクト

月額：30,000円（税込）
利用回数：月8回
指導時間：1回60分
基本的な食事サポート付き
契約期間：1か月単位
特別価格適用：最大3か月間

━━━━━━━━━━━━━━━━━━

お客様へご連絡のうえ、
日程調整・サービス説明を行ってください。

※申し込み時点では契約・予約は未確定です。

RE:BORN
POWERED BY RESET
`;

    // RESET通常メール本文
    const resetMail = `
RESET公式ホームページから
新しいお問い合わせが届きました。

━━━━━━━━━━━━━━━━━━
お問い合わせ内容
━━━━━━━━━━━━━━━━━━

■ お問い合わせ種別
${type}

■ お名前
${name}

■ メールアドレス
${email}

■ 電話番号
${phone || "未入力"}

■ 希望店舗
${location}

■ 第1希望日時
${date1 || "未入力"} ${time1 || ""}

■ 第2希望日時
${date2 || "未入力"} ${time2 || ""}

■ トレーニングの目的
${goal || "未入力"}

■ ご質問・ご要望
${message || "なし"}

■ 個人情報の取り扱い
同意済み

━━━━━━━━━━━━━━━━━━

お客様へご連絡のうえ、
日程調整を行ってください。

RESET PERSONAL TRAINING
公式ホームページ
`;

    const mailText = isReborn
      ? rebornMail
      : resetMail;

    // Resendを利用したメール送信
    const response = await fetch(
      "https://api.resend.com/emails",
      {
        method: "POST",

        headers: {
          "Authorization":
            `Bearer ${process.env.RESEND_API_KEY}`,

          "Content-Type": "application/json"
        },

        body: JSON.stringify({

          from: process.env.RESEND_FROM_EMAIL,

          to: ["kai612kotoni@gmail.com"],

          reply_to: email,

          subject: mailSubject,

          text: mailText

        }),

        signal: AbortSignal.timeout(10000)
      }
    );

    if (!response.ok) {

      console.error(
        "Resend delivery error:",
        response.status
      );

      return res.status(502).json({
        success: false
      });

    }

    return res.status(200).json({
      success: true
    });

  } catch (error) {

    console.error("Contact API error");

    return res.status(500).json({
      success: false
    });

  }

};
