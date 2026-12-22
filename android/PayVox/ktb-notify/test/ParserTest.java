package th.coffeesukjai.ktbnotify;

/** ทดสอบ AmountParser บนคอมพิวเตอร์ (ไม่ต้องใช้ Android) */
public class ParserTest {
    private static int failed = 0;

    private static void check(String text, boolean expectIn, double expectAmount) {
        boolean in = AmountParser.looksLikeMoneyIn(text);
        double amount = AmountParser.parse(text);
        boolean ok = (in == expectIn) && Math.abs(amount - expectAmount) < 0.001;
        if (!ok) failed++;
        System.out.println((ok ? "PASS" : "FAIL") + " | in=" + in + " amount=" + amount
                + " (expect in=" + expectIn + ", amount=" + expectAmount + ") | " + text);
    }

    public static void main(String[] args) {
        check("เงินเข้า 150.00 บาท", true, 150.00);
        check("มีเงินเข้าบัญชี xxx-x-x1234-5 จำนวน 1,250.50 บาท", true, 1250.50);
        check("รับโอนเงิน 150 บาท", true, 150.00);
        check("Krungthai NEXT เงินเข้า 99.00 บาท เวลา 14:28", true, 99.00);
        check("เงินเข้า 1,500.00 บาท ยอดคงเหลือ 20,000.00 บาท", true, 1500.00);
        check("ยอดคงเหลือ 20,000.00 บาท เงินเข้า 1,500.00 บาท", true, 1500.00);
        check("เงินเข้า 150.00 บาท (บัญชี xxx-x-x1234-5) เวลา 14:28:45", true, 150.00);
        check("เงินออก 200.00 บาท", false, 0);
        check("โอนออก 100.00 บาท", false, 0);
        check("ชำระค่าสินค้า 350.00 บาท", false, 0);
        check("Krungthai NEXT: เงินเข้า 12.34 บาท", true, 12.34);
        check("เงินเข้า 1,000 บาท", true, 1000.00);
        check("แจ้งเตือนทั่วไป ไม่มีตัวเลข", false, 0);

        System.out.println(failed == 0 ? "ALL PASS" : (failed + " FAILED"));
        if (failed > 0) System.exit(1);
    }
}
