"use client";

import { Fragment, useState } from "react";
import { Clock3, Coffee, CupSoda, Minus, Plus, Sandwich, Trash2, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { Item, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemSeparator, ItemTitle } from "@/components/ui/item";
import { RadioCard } from "@/components/ui/radio-card";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Specimen } from "../_catalog";

const currency = new Intl.NumberFormat("ko-KR");
const won = (amount: number) => currency.format(amount) + "원";

function Tables() {
  return (
    <fieldset data-example="tables" className="w-full min-w-0">
      <legend className="mb-3 font-semibold">이용 중인 테이블</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        {([["01", 3, 4, "35:20", 28500], ["02", 2, 2, "09:12", 10500]] as const).map(([number, orders, guests, time, total]) =>
          <RadioCard key={number} name="service-table" value={number} title={"테이블 " + number}
            defaultChecked={number === "01"} description={
              <span className="flex flex-col gap-2 tabular-nums">
                <span>주문 {orders}건</span>
                <span className="flex flex-wrap gap-2">
                  <span className="flex items-center gap-1"><Users className="size-4" aria-hidden />{guests}명 / 4석</span>
                  <span className="flex items-center gap-1"><Clock3 className="size-4" aria-hidden />{time}</span>
                </span>
                <strong className="text-base">{won(total)}</strong>
                <Badge variant="warning">결제 전</Badge>
              </span>
            } />)}
      </div>
    </fieldset>
  );
}

function Quantity() {
  const [value, setValue] = useState("2");
  const [removed, setRemoved] = useState(false);
  function changeRemoved(next: boolean) {
    setRemoved(next);
    requestAnimationFrame(() => document.getElementById("quantity-action")?.focus());
  }
  const quantity = Number(value);
  const valid = Number.isInteger(quantity) && quantity >= 1 && quantity <= 999;
  return (
    <div data-example="order-quantity" className="w-full">
      {removed ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span role="status">주문에서 뺐습니다.</span>
          <Button id="quantity-action" size="sm" variant="outline" onClick={() => changeRemoved(false)}>실행 취소</Button>
        </div>
      ) : (
        <Item variant="outline">
          <ItemMedia variant="icon"><Sandwich aria-hidden /></ItemMedia>
          <ItemContent>
            <ItemTitle>바질 샌드위치</ItemTitle>
            <ItemDescription>개당 7,500원 · 소스 별도</ItemDescription>
          </ItemContent>
          <strong role="status" className="tabular-nums">{valid ? won(7500 * quantity) : "수량 확인"}</strong>
          <div className="flex w-full flex-wrap items-center gap-2">
            <Button aria-label="수량 줄이기" variant="outline" size="icon-sm" disabled={!valid || quantity <= 1}
              onClick={() => setValue(String(quantity - 1))}><Minus /></Button>
            <Input aria-label="샌드위치 수량" inputMode="numeric" className="w-16 text-center"
              value={value} aria-invalid={!valid} aria-describedby={valid ? undefined : "quantity-help"}
              onChange={(e) => { if (/^\d{0,3}$/.test(e.target.value)) setValue(e.target.value); }}
              onBlur={() => { if (valid) setValue(String(quantity)); }} />
            <Button aria-label="수량 늘리기" variant="outline" size="icon-sm" disabled={!valid || quantity >= 999}
              onClick={() => setValue(String(quantity + 1))}><Plus /></Button>
            <IconButton id="quantity-action" aria-label="주문에서 빼기" size="compact" className="ml-auto" onClick={() => changeRemoved(true)}>
              <Trash2 aria-hidden />
            </IconButton>
          </div>
          {!valid && <p id="quantity-help" role="alert">1~999개까지 입력하세요.</p>}
        </Item>
      )}
    </div>
  );
}

const dishes = [
  { name: "바질 샌드위치", option: "소스 별도", quantity: 2, icon: Sandwich },
  { name: "카페라테", option: "오트밀크", quantity: 1, icon: Coffee },
  { name: "귤 에이드", option: "얼음 적게", quantity: 1, icon: CupSoda },
];

function Kitchen() {
  const [tickets, setTickets] = useState(["조리 중", "조리 중", "완료"]);
  const completed = tickets.filter((status) => status === "완료").length;
  const active = tickets.filter((status) => status !== "취소").length;
  function update(index: number, status: string) {
    setTickets(tickets.map((current, i) => i === index ? status : current));
  }
  return (
    <div data-example="kitchen" className="grid w-full gap-4 md:grid-cols-4">
      <div className="flex flex-col items-start gap-2">
        <h3 className="text-lg font-semibold">테이블 01</h3>
        <p className="text-muted-foreground">주문 #124 · 매장</p>
        <span className="flex items-center gap-1"><Clock3 className="size-4" aria-hidden />07:13 경과</span>
        <strong role="status">{active ? "완료 " + completed + "/" + active : "전체 취소"}</strong>
      </div>
      {dishes.map(({ name, option, quantity, icon: Icon }, i) =>
        <Card size="sm" key={name} role="group" aria-label={name}>
          <CardHeader>
            <Icon className="mb-2 size-8" aria-hidden />
            <CardTitle>{name} × {quantity}</CardTitle>
            <CardDescription>{option}</CardDescription>
          </CardHeader>
          <CardContent className="mt-auto flex flex-col gap-2">
            <Badge variant={tickets[i] === "완료" ? "success" : tickets[i] === "취소" ? "muted" : "info"}>{tickets[i]}</Badge>
            <Button size="sm" variant="outline" onClick={() => update(i, tickets[i] === "조리 중" ? "완료" : "조리 중")}>
              {tickets[i] === "조리 중" ? "조리 완료" : "다시 조리"}
            </Button>
            <Button size="sm" variant="ghost" disabled={tickets[i] !== "조리 중"} onClick={() => update(i, "취소")}>주문 취소</Button>
          </CardContent>
        </Card>)}
    </div>
  );
}

function Stock() {
  const [saved, setSaved] = useState({ count: "120", selling: true });
  const [draft, setDraft] = useState(saved);
  const dirty = draft.count !== saved.count || draft.selling !== saved.selling;
  return (
    <Card data-example="stock" className="w-full">
      <CardHeader>
        <CardTitle>바질 샌드위치</CardTitle>
        <CardDescription role="status">{Number(saved.count) === 0 ? "품절" : saved.selling ? "판매 중" : "판매 중지"} · 재고 {saved.count}개</CardDescription>
      </CardHeader>
      <CardContent>
        <form className="flex flex-col gap-3" onSubmit={(event) => {
          event.preventDefault();
          const next = { ...draft, count: String(Number(draft.count)) };
          setSaved(next);
          setDraft(next);
        }}>
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="stock-count">남은 수량</Label>
            <Input type="number" id="stock-count" className="w-24" min={0} max={9999} required
              value={draft.count} onChange={(e) => setDraft({ ...draft, count: e.target.value })} />
          </div>
          <div className="flex items-center justify-between gap-3">
            <Label id="stock-sale-label" htmlFor="stock-sale">판매 허용</Label>
            <Switch id="stock-sale" aria-labelledby="stock-sale-label" checked={draft.selling} onCheckedChange={(selling) => setDraft({ ...draft, selling })} />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="sm" disabled={!dirty}>적용</Button>
            <Button type="button" size="sm" variant="outline" disabled={!dirty} onClick={() => setDraft(saved)}>되돌리기</Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function Booking() {
  const [reserved, setReserved] = useState<Record<string, string>>({ "11:00": "다온", "13:00": "여울" });
  const [booking, setBooking] = useState<string | null>(null);
  const [guest, setGuest] = useState("");
  function update(time: string, name: string) {
    const next = { ...reserved };
    if (name) next[time] = name;
    else delete next[time];
    setReserved(next);
    setBooking(null);
    requestAnimationFrame(() => document.getElementById("slot-" + time)?.focus());
  }
  return (
    <Card data-example="booking" className="w-full">
      <CardHeader>
        <CardTitle>테이블 03 · 최대 4인</CardTitle>
        <CardDescription role="status">점심 예약 {Object.keys(reserved).length}건</CardDescription>
      </CardHeader>
      <CardContent>
        <ItemGroup>
          {["11:00", "12:00", "13:00", "14:00"].map((time, index) => {
            const name = reserved[time];
            return (
              <Fragment key={time}>
                {index > 0 && <ItemSeparator />}
                <Item role="listitem" size="xs">
                  <ItemContent>
                    <ItemTitle>{time}</ItemTitle>
                    {name && <ItemDescription className="wrap-anywhere">{name}</ItemDescription>}
                  </ItemContent>
                  <Badge variant={name ? "info" : "outline"}>{name ? "예약됨" : "빈자리"}</Badge>
                  {name ? (
                    <Button id={"slot-" + time} size="xs" variant="ghost" aria-label={time + " 예약 취소"}
                      onClick={() => update(time, "")}>취소</Button>
                  ) : (
                    <Dialog open={booking === time} onOpenChange={(open) => {
                      setGuest("");
                      setBooking(open ? time : null);
                    }}>
                      <DialogTrigger render={<Button id={"slot-" + time} size="xs" variant="ghost" aria-label={time + " 예약하기"} />}>
                        예약
                      </DialogTrigger>
                      <DialogContent>
                        <DialogHeader>
                          <DialogTitle>{time} 예약</DialogTitle>
                          <DialogDescription>테이블 03 · 최대 4인</DialogDescription>
                        </DialogHeader>
                        <form className="flex flex-col gap-3" onSubmit={(event) => {
                          event.preventDefault();
                          if (guest.trim()) update(time, guest.trim());
                        }}>
                          <Label htmlFor="booking-guest">예약자 이름</Label>
                          <Input id="booking-guest" required maxLength={20} value={guest}
                            onChange={(event) => setGuest(event.target.value)} />
                          <Button type="submit" disabled={!guest.trim()}>예약 확인</Button>
                        </form>
                      </DialogContent>
                    </Dialog>
                  )}
                </Item>
              </Fragment>
            );
          })}
        </ItemGroup>
      </CardContent>
    </Card>
  );
}

function Payment() {
  const [paid, setPaid] = useState(false);
  return (
    <Card data-example="receipt" className="w-full">
      <CardHeader><CardTitle>결제 내역 · 주문 #125</CardTitle></CardHeader>
      <CardContent className="flex flex-col gap-3">
        <dl className="flex flex-col gap-2 tabular-nums">
          {([["상품 소계 · 3개", 18000], ["세금", 1800], ["쿠폰 할인", -1300]] as const).map(([label, amount]) =>
            <div key={label} className="flex justify-between gap-2"><dt>{label}</dt><dd>{won(amount)}</dd></div>)}
          <div className="flex flex-wrap justify-between gap-2">
            <dt>배송비</dt><dd><del className="text-muted-foreground">3,000원</del> 1,500원</dd>
          </div>
        </dl>
        <Separator />
        <div className="flex flex-wrap justify-between gap-2 text-lg font-semibold"><span>합계</span><span>20,000원</span></div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span role="status">{paid ? "카드 결제 완료 · 잔액 0원" : "미결제 · 잔액 20,000원"}</span>
          <Dialog>
            <DialogTrigger render={<Button variant="link" size="sm" />}>결제 내역 보기</DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>주문 #125 · 결제 내역</DialogTitle>
                <DialogDescription>{paid ? "카드 승인 · 20,000원" : "아직 승인된 결제가 없습니다."}</DialogDescription>
              </DialogHeader>
            </DialogContent>
          </Dialog>
          <Button variant="outline" size="sm" onClick={() => setPaid(!paid)}>{paid ? "기록 되돌리기" : "완료로 표시"}</Button>
        </div>
      </CardContent>
    </Card>
  );
}

export function ServiceExamples() {
  return (
    <>
      <Specimen name="radio-card.tsx" covers="badge" state="이용 중인 테이블"><Tables /></Specimen>
      <Specimen name="item.tsx" covers="input button icon-button" state="주문 수량과 금액"><Quantity /></Specimen>
      <Specimen name="card.tsx" covers="badge button" state="주방 주문표와 진행 상태" span><Kitchen /></Specimen>
      <Specimen name="switch.tsx" covers="card input button label" state="재고와 판매 상태"><Stock /></Specimen>
      <Specimen name="item.tsx" covers="card badge button dialog input label" state="시간대별 예약"><Booking /></Specimen>
      <Specimen name="card.tsx" covers="button separator dialog" state="결제 금액과 잔액" span><Payment /></Specimen>
    </>
  );
}
