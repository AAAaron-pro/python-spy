"""觀念動畫的示範程式。tools/build.py 會實際執行並逐行記錄狀態，產生播放畫面。
行尾寫 `#> 說明` ＝ 這行執行完時顯示的說明（說明本身不會出現在畫面上的程式碼裡）。
"""

DEMOS = [
    # ---------- W1–W2 輸出入・型態 ----------
    ("io", "print 的 sep 與 end", '''
print("A", "B", "C", sep="-")    #> sep 放在每個值「之間」，結尾照常換行
print("Hi", end=" ")             #> end 取代結尾的換行，下一個 print 會接在同一行
print("there")                   #> 接在 Hi 後面，這次 end 是預設的換行
'''),
    ("io", "input() 拿到的永遠是字串", '''
s = "7"          #> 假裝使用者輸入 7：input() 回傳的是字串 "7"
print(s * 2)     #> 字串 * 2 是重複兩次，印出 77
n = int(s)       #> int() 轉成整數 7
print(n * 2)     #> 整數 * 2 才是 14
'''),
    ("io", "// 與 % 遇到負數", '''
a = 7 // 2       #> // 是「往下取整」：3.5 往下是 3
b = -7 // 2      #> -3.5 往下是 -4，不是 -3
c = -7 % 2       #> 餘數跟除數同號：-7 = 2*(-4) + 1，所以是 1
print(a, b, c)
'''),
    # ---------- 字串 ----------
    ("str", "字串不可變：方法回傳新字串", '''
s = "pikachu"
t = s.upper()    #> upper() 產生一個新字串給 t
print(s, t)      #> 原本的 s 沒變
s = s.upper()    #> 要改 s，就得把結果再指定回 s
print(s)
'''),
    ("str", "ord / chr：字母位移", '''
word = "abc"
out = ""
for ch in word:
    code = ord(ch) + 1     #> ord 把字元變成編號，+1 往後移一位
    out = out + chr(code)  #> chr 把編號變回字元
print(out)
'''),
    # ---------- W2 條件・迴圈 ----------
    ("loop", "break 與 continue", '''
for n in range(1, 8):
    if n % 2 == 0:
        continue            #> 偶數：continue 跳過這一圈剩下的部分
    if n > 4:
        break               #> 超過 4：break 直接離開整個迴圈
    print(n, end=" ")       #> 只有沒被跳過的奇數會印出來
'''),
    ("loop", "while 累加", '''
total = 0
i = 1
while total < 10:       #> 每圈開頭先檢查條件
    total += i          #> 累加
    i += 1
print(i, total)         #> 條件不成立才離開，注意 i 已經多加了一次
'''),
    ("loop", "巢狀迴圈印三角形", '''
for i in range(1, 4):
    for j in range(i):      #> 內圈跑 i 次
        print("*", end="")
    print()                 #> 內圈跑完才換行
'''),
    # ---------- W2–W3 串列 ----------
    ("list", "b = a 是同一個串列", '''
a = [1, 2]
b = a           #> b 和 a 指向同一個串列（看顏色編號）
c = a[:]        #> 切片複製出一個新串列
b.append(3)     #> 透過 b 改，a 也看得到
print(a, c)     #> c 是另一個串列，不受影響
'''),
    ("list", "sort() 與 sorted()", '''
nums = [3, 1, 2]
r = nums.sort()       #> sort() 原地排序，回傳 None
print(r, nums)
m = sorted([9, 7, 8]) #> sorted() 回傳一個新的排好的串列
print(m)
'''),
    ("list", "[[0] * 2] * 2 的陷阱", '''
grid = [[0] * 2] * 2   #> 外層 * 2 複製的是「同一個內層串列」兩次
grid[0][0] = 9         #> 改第一列，第二列也跟著變
print(grid)
ok = [[0] * 2 for _ in range(2)]   #> 推導式每次都建新的內層串列
ok[0][0] = 9
print(ok)
'''),
    # ---------- W3–W4 函式 ----------
    ("func", "可變預設參數的陷阱", '''
def add(item, box=[]):
    box.append(item)    #> 預設的 [] 只在 def 時建立一次，每次呼叫共用
    return box

print(add("A"))
print(add("B"))         #> 第二次呼叫拿到的是同一個串列，所以有 A 和 B
'''),
    ("func", "區域變數與全域變數", '''
x = 10
def f():
    x = 99          #> 函式裡指定 x，建立的是「區域」x
    print("裡面", x)

f()
print("外面", x)    #> 全域的 x 沒被改到
'''),
    ("func", "遞迴：呼叫堆疊長高再收回", '''
def fact(n):
    if n == 1:
        return 1        #> 最底層：不再呼叫，開始一層層回傳
    return n * fact(n - 1)

print(fact(3))          #> 3 * 2 * 1 = 6
'''),
    # ---------- W4–W5 字典・工具・例外 ----------
    ("tools", "字典計數：get 的預設值", '''
count = {}
for t in ["火", "水", "火"]:
    count[t] = count.get(t, 0) + 1   #> 沒有這個鍵時 get 回傳預設值 0
print(count)
'''),
    ("tools", "zip 與 enumerate", '''
names = ["皮卡丘", "小火龍"]
hps = [120, 118]
for i, (n, h) in enumerate(zip(names, hps)):   #> zip 一對一配對，enumerate 加上編號
    print(i, n, h)
'''),
    ("tools", "try / except 的流程", '''
for s in ["10", "abc"]:
    try:
        n = int(s)          #> "abc" 轉整數會出錯，直接跳到 except
        print("轉成", n)
    except ValueError:
        print("不是數字", s)
'''),
    # ---------- W8 類別 ----------
    ("class", "每個實例有自己的資料", '''
class Pokemon:
    def __init__(self, name, hp):
        self.name = name     #> self 就是正在建立的那一隻
        self.hp = hp

p = Pokemon("皮卡丘", 120)
q = Pokemon("傑尼龜", 127)   #> 第二隻是另一個物件，有自己的 name 和 hp
p.hp = p.hp - 30            #> 只改到 p
print(p.hp, q.hp)
'''),
    ("class", "類別屬性：大家共用一份", '''
class Pokemon:
    count = 0
    def __init__(self, name):
        self.name = name
        Pokemon.count += 1   #> 改的是類別身上的 count

a = Pokemon("皮卡丘")        #> count 寫在方法外面，存在類別卡片上，所有實例共用
b = Pokemon("小火龍")
b.count = 100           #> 對實例指定，只是幫 b 多建一個自己的 count
print(Pokemon.count, a.count, b.count)
'''),
    # ---------- W11 封裝 ----------
    ("encap", "setter 把 HP 擋在範圍內", '''
class Pokemon:
    def __init__(self, hp):
        self.max_hp = hp
        self._hp = hp
    @property
    def hp(self):
        return self._hp
    @hp.setter
    def hp(self, value):
        if value < 0:
            value = 0
        elif value > self.max_hp:
            value = self.max_hp          #> 超過上限，被改回 max_hp
        self._hp = value

p = Pokemon(120)
p.hp = 999          #> 看起來是賦值，其實會進到 setter 裡檢查
print(p.hp)
p.hp -= 200         #> -= 先讀（getter）再寫（setter），變負數被擋成 0
print(p.hp)
'''),
    ("encap", "classmethod：從一行文字建立物件", '''
class Pokemon:
    def __init__(self, name, hp):
        self.name = name
        self.hp = hp
    @classmethod
    def from_line(cls, line):
        name, hp = line.split(",")     #> split 出來都是字串
        return cls(name, int(hp))      #> cls 就是 Pokemon，hp 記得轉 int

p = Pokemon.from_line("雷丘,150")
print(p.name, p.hp + 10)
'''),
    # ---------- W11 繼承 ----------
    ("inherit", "super().__init__ 先做父類別的設定", '''
class Pokemon:
    def __init__(self, name, ptype):
        self.name = name
        self.ptype = ptype

class FirePokemon(Pokemon):
    def __init__(self, name):
        super().__init__(name, "火")   #> 先讓父類別設定 name、ptype
        self.burn = 10                 #> 再加上火系自己的資料

c = FirePokemon("小火龍")
print(c.name, c.ptype, c.burn)
'''),
    ("inherit", "多型：同一句呼叫，各自的版本", '''
class Pokemon:
    def __init__(self, name):
        self.name = name
    def special(self):
        return "撞擊"

class Fire(Pokemon):
    def special(self):
        return "噴射火焰"          #> 覆寫：子類別有同名方法就用自己的

class Water(Pokemon):
    pass                          #> 沒有覆寫，往父類別找

team = [Fire("小火龍"), Water("傑尼龜")]
for p in team:
    print(p.name, p.special())    #> 同一句 p.special()，依物件的類別決定執行哪個
'''),
    # ---------- W11 爬蟲 ----------
    ("crawl", "一張一張卡片拿資料", '''
from bs4 import BeautifulSoup
html = """<div class="card"><h2 class="name">皮卡丘</h2><span class="type">電</span><a href="/p/1">詳細</a></div>
<div class="card"><h2 class="name">小火龍</h2><span class="type">火</span><a href="/p/2">詳細</a></div>"""
soup = BeautifulSoup(html, "html.parser")
rows = []
for card in soup.select("div.card"):          #> select 回傳所有卡片
    name = card.select_one(".name").text      #> 在「這張卡片裡」找名字
    link = card.find("a")["href"]             #> 屬性用 ["href"] 拿
    rows.append([name, link])
print(rows)
'''),
    ("crawl", "跟著「下一頁」翻到底", '''
from urllib.parse import urljoin
pages = {"/": ("皮卡丘", "/page/2"), "/page/2": ("雷丘", "/page/3"), "/page/3": ("噴火龍", None)}
url = "/"
names = []
while url:
    name, nxt = pages[url]              #> 假裝這是 requests.get(url) 拿到的資料
    names.append(name)
    url = urljoin(url, nxt) if nxt else None   #> 沒有下一頁就變 None，迴圈結束
print(names)
'''),
]
