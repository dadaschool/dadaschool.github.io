/* 타자연습 기본 지문 — 모두 이 앱을 위해 새로 쓴 글이다 (저작권 문제 없음).
   교사가 올린 지문은 서버에 있고, 학생 화면이 이 목록과 합쳐서 보여 준다.

   lang : ko 한글 · en 영어 · py 파이썬
   kind : word 단어 (한 줄에 하나) · short 단문 (한 줄에 한 문장) · long 장문 (여러 줄 글 하나)
   id   : "b-" 로 시작 (서버 지문은 숫자) — 교사 화면에서 기본 지문을 숨길 때 이 값을 쓴다. 바꾸지 말 것. */
window.TYPING_TEXTS = [
/* ===================== 한글 ===================== */
{ id: "b-ko-w1", lang: "ko", kind: "word", title: "생활 낱말", body: `
학교
교실
친구
선생님
운동장
도서관
급식
체육복
방과후
시간표
교과서
공책
연필
지우개
필통
가방
신발장
복도
계단
창문
칠판
책상
의자
사물함
방학
졸업식
입학식
체험학습
수행평가
동아리
봉사활동
청소
당번
조회
종례
건강
운동
축구
농구
배구
줄넘기
달리기
수영
자전거
산책
등산
여행
가족
부모님
동생
언니
오빠
누나
할머니
할아버지
이웃
마을
시장
병원
약국
우체국
은행
소방서
경찰서
버스
지하철
기차
비행기
바다
하늘
구름
바람
햇살
무지개
나무
꽃밭
열매
씨앗
강아지
고양이
토끼
다람쥐
참새
나비
` },
{ id: "b-ko-w2", lang: "ko", kind: "word", title: "정보 교과 낱말", body: `
컴퓨터
키보드
마우스
모니터
프린터
스피커
저장장치
메모리
중앙처리장치
운영체제
소프트웨어
하드웨어
프로그램
알고리즘
순서도
의사코드
변수
조건문
반복문
함수
입력
출력
자료
정보
데이터
파일
폴더
인터넷
네트워크
누리집
검색
비밀번호
개인정보
저작권
인공지능
로봇
센서
디지털
아날로그
이진수
압축
암호
보안
백신
해킹
코딩
디버깅
오류
실행
저장
` },
{ id: "b-ko-w3", lang: "ko", kind: "word", title: "받침·겹받침 낱말", body: `
닭고기
삶은달걀
읽기
넓다
앉다
많다
싫다
밟다
젊은이
흙탕물
값싸다
몫
넋
없다
옮기다
핥다
읊다
끓이다
괜찮다
훑어보다
꽃잎
낚시
밖
부엌
깎다
볶음밥
쌓다
씻다
짧다
떫다
` },
{ id: "b-ko-s1", lang: "ko", kind: "short", title: "생활 문장", body: `
오늘은 하늘이 맑고 바람이 시원하다.
아침에 일찍 일어나 운동장을 두 바퀴 걸었다.
점심시간에 친구와 도서관에서 책을 읽었다.
수업 시간에는 선생님 말씀을 귀 기울여 듣는다.
모르는 것이 있으면 부끄러워하지 말고 질문하자.
급식실에서는 차례를 지켜 줄을 선다.
교실을 깨끗하게 쓰면 모두가 기분이 좋아진다.
작은 약속도 지키는 사람이 믿음을 얻는다.
방과 후에 동생과 함께 자전거를 탔다.
주말에는 가족과 함께 시장에 가서 장을 보았다.
꾸준히 연습하면 실력은 반드시 늘어난다.
실수는 배움의 한 부분이니 너무 걱정하지 말자.
비가 오는 날에는 우산을 꼭 챙겨야 한다.
물은 하루에 여러 번 나누어 마시는 것이 좋다.
친구의 이야기를 끝까지 들어 주는 것도 배려이다.
복도에서는 뛰지 말고 오른쪽으로 걸어 다니자.
오늘 할 일을 미루지 않으면 내일이 가벼워진다.
고마운 마음은 말로 표현할 때 더 잘 전해진다.
창문을 열어 교실 공기를 자주 바꾸어 주자.
계단을 오를 때는 난간을 잡고 천천히 오른다.
나뭇잎이 노랗게 물들어 가을이 깊어 간다.
저녁노을이 붉게 물들어 하늘이 아름다웠다.
새로운 운동을 배우는 일은 언제나 설렌다.
사용한 물건은 제자리에 두는 습관을 들이자.
하루를 마치며 오늘 배운 것을 한 줄로 적어 본다.
` },
{ id: "b-ko-s2", lang: "ko", kind: "short", title: "정보 교과 문장", body: `
컴퓨터는 입력, 처리, 출력, 저장의 기능을 가진다.
알고리즘은 문제를 해결하는 절차를 차례대로 나타낸 것이다.
순서도는 알고리즘을 기호와 화살표로 그린 그림이다.
변수는 값을 저장하는 이름이 붙은 공간이다.
조건문은 조건이 참인지 거짓인지에 따라 다르게 실행한다.
반복문은 같은 명령을 여러 번 실행할 때 쓴다.
비밀번호는 다른 사람이 쉽게 짐작할 수 없게 만든다.
개인정보는 함부로 다른 사람에게 알려 주지 않는다.
다른 사람의 글이나 사진을 쓸 때는 출처를 밝힌다.
인터넷에서 본 정보가 사실인지 여러 곳에서 확인한다.
컴퓨터는 모든 자료를 0과 1로 바꾸어 처리한다.
프로그램의 오류를 찾아 고치는 일을 디버깅이라고 한다.
인공지능은 많은 데이터에서 규칙을 찾아 배운다.
센서는 빛이나 소리 같은 주변의 정보를 측정한다.
파일을 압축하면 저장 공간을 아낄 수 있다.
` },
{ id: "b-ko-l1", lang: "ko", kind: "long", title: "컴퓨터가 하는 일", body: `
우리는 하루에도 여러 번 컴퓨터를 사용한다.
휴대전화, 노트북, 교실의 전자칠판도 모두 컴퓨터이다.
컴퓨터가 하는 일은 크게 네 가지로 나눌 수 있다.
먼저 키보드나 마우스, 카메라를 통해 자료를 입력받는다.
입력된 자료는 중앙처리장치에서 계산하고 처리한다.
처리한 결과는 모니터나 스피커, 프린터로 출력한다.
그리고 필요한 자료는 저장장치에 보관해 두었다가 다시 쓴다.
컴퓨터는 이 모든 일을 사람이 만든 프로그램에 따라 한다.
프로그램은 컴퓨터가 해야 할 일을 차례대로 적은 명령의 모음이다.
그래서 같은 컴퓨터라도 어떤 프로그램을 쓰느냐에 따라 하는 일이 달라진다.
컴퓨터를 잘 쓰려면 컴퓨터가 일하는 방식을 이해하는 것이 좋다.
원리를 알면 문제가 생겼을 때 스스로 해결할 수 있다.
` },
{ id: "b-ko-l2", lang: "ko", kind: "long", title: "알고리즘으로 생각하기", body: `
라면을 끓이는 방법을 다른 사람에게 설명한다고 생각해 보자.
냄비에 물을 붓고, 불을 켜고, 물이 끓으면 면과 스프를 넣는다.
그리고 몇 분 동안 더 끓인 다음 불을 끄면 라면이 완성된다.
이처럼 어떤 일을 해결하는 순서를 정리한 것을 알고리즘이라고 한다.
좋은 알고리즘은 누가 따라 해도 같은 결과가 나와야 한다.
그래서 각 단계는 분명하고 정확하게 적어야 한다.
또 알고리즘은 반드시 언젠가는 끝나야 한다.
끝없이 같은 일을 되풀이한다면 문제를 해결할 수 없기 때문이다.
알고리즘은 글로 쓰거나 순서도로 그려서 나타낼 수 있다.
프로그래밍 언어로 쓰면 컴퓨터가 직접 실행할 수도 있다.
생활 속의 일을 단계로 나누어 보는 연습을 하면
복잡한 문제도 차근차근 풀어 나가는 힘이 길러진다.
` },
{ id: "b-ko-l3", lang: "ko", kind: "long", title: "나를 지키는 개인정보 보호", body: `
이름, 생년월일, 전화번호, 주소는 모두 개인정보이다.
학교 이름이나 얼굴 사진도 나를 알아볼 수 있는 정보가 된다.
개인정보가 다른 사람의 손에 들어가면 나쁘게 쓰일 수 있다.
그래서 누리소통망에 글이나 사진을 올릴 때는 한 번 더 생각해야 한다.
모르는 사람이 보낸 문자의 주소는 함부로 누르지 않는다.
비밀번호는 생일이나 전화번호처럼 쉽게 짐작할 수 있는 것을 피한다.
여러 누리집에 같은 비밀번호를 쓰지 않는 것도 중요하다.
공용 컴퓨터를 쓴 뒤에는 반드시 로그아웃을 한다.
친구의 개인정보도 내 것처럼 소중하게 지켜 주어야 한다.
허락 없이 친구의 사진을 올리는 것은 친구의 권리를 침해하는 일이다.
작은 습관이 모여 나와 친구를 안전하게 지켜 준다.
` },
{ id: "b-ko-l4", lang: "ko", kind: "long", title: "인공지능과 함께 사는 세상", body: `
요즘에는 인공지능이 들어간 기기를 쉽게 볼 수 있다.
말로 명령하면 음악을 틀어 주는 스피커가 있고
사진 속 물건의 이름을 알려 주는 앱도 있다.
인공지능은 많은 데이터를 살펴보며 그 안의 규칙을 찾아낸다.
예를 들어 고양이 사진을 수없이 보면 고양이의 특징을 배우게 된다.
그래서 인공지능이 배우는 데이터가 무엇인지가 매우 중요하다.
데이터가 한쪽으로 치우쳐 있으면 인공지능도 치우친 판단을 내린다.
인공지능이 알려 준 답이 항상 옳은 것은 아니다.
중요한 일일수록 사람이 다시 확인하고 판단해야 한다.
인공지능을 잘 쓰는 사람은 질문을 잘 하고 결과를 꼼꼼히 살핀다.
도구를 현명하게 쓰는 힘이 앞으로 더욱 필요해질 것이다.
` },
{ id: "b-ko-l5", lang: "ko", kind: "long", title: "가을 체육대회", body: `
아침부터 운동장에는 반마다 만든 깃발이 바람에 흔들렸다.
우리 반은 며칠 전부터 단체 줄넘기를 열심히 연습했다.
처음에는 열 번을 넘기도 어려워서 모두 속상해했다.
하지만 줄을 돌리는 친구와 박자를 맞추는 방법을 찾고 나서
조금씩 기록이 늘어 마지막 연습에서는 서른 번을 넘었다.
드디어 경기가 시작되자 응원 소리가 운동장을 가득 채웠다.
중간에 한 친구가 발이 걸려 줄이 멈추었지만
아무도 그 친구를 탓하지 않고 다시 힘을 내자고 외쳤다.
결과는 아쉽게도 2등이었지만 모두의 얼굴에는 웃음이 가득했다.
함께 연습하고 서로를 믿었던 시간이 무엇보다 값진 선물이었다.
` },

/* ===================== 영어 ===================== */
{ id: "b-en-w1", lang: "en", kind: "word", title: "Everyday Words", body: `
school
class
friend
teacher
student
library
lunch
music
science
history
math
english
homework
pencil
eraser
notebook
desk
chair
window
door
family
mother
father
brother
sister
house
garden
kitchen
breakfast
dinner
water
apple
banana
orange
bread
morning
evening
weekend
holiday
summer
winter
spring
autumn
weather
sunny
cloudy
rainy
windy
happy
tired
hungry
quiet
brave
kind
fast
slow
bicycle
soccer
basketball
swimming
` },
{ id: "b-en-w2", lang: "en", kind: "word", title: "Computer Words", body: `
computer
keyboard
mouse
monitor
printer
screen
memory
storage
program
software
hardware
algorithm
variable
function
loop
condition
input
output
data
file
folder
network
internet
website
browser
password
privacy
security
robot
sensor
digital
binary
code
debug
error
save
open
click
type
search
` },
{ id: "b-en-s1", lang: "en", kind: "short", title: "Everyday Sentences", body: `
I get up at seven every morning.
My best friend sits next to me in class.
We have science and music on Monday.
The library is quiet and full of good books.
Please close the window when it rains.
She rides her bike to school every day.
Our team won the soccer game yesterday.
I always drink a glass of water after exercise.
Can you help me carry these boxes?
He practices the piano for an hour after dinner.
The weather is warm and sunny today.
Let's meet in front of the main gate at noon.
Reading every day makes your English better.
Thank you for listening to my story.
Do not run in the hallway.
We planted flowers in the school garden.
It takes ten minutes to walk to the station.
My little brother likes to draw animals.
Please write your name at the top of the paper.
Practice makes progress, not perfection.
` },
{ id: "b-en-s2", lang: "en", kind: "short", title: "Computer Sentences", body: `
A computer follows the instructions in a program.
An algorithm is a list of steps to solve a problem.
A variable stores a value with a name.
A loop repeats the same commands many times.
Never share your password with anyone.
Check facts on more than one website.
Save your file before you close the program.
Computers store all data as zeros and ones.
Finding and fixing errors is called debugging.
A sensor measures light, sound, or temperature.
` },
{ id: "b-en-l1", lang: "en", kind: "long", title: "My School Day", body: `
My school day starts at eight thirty in the morning.
I usually walk to school with my friend who lives next door.
In the first class, we often read a short story together.
Our teacher asks us questions, and we share our ideas.
During the break, some students play table tennis.
Others sit by the window and talk about their favorite songs.
Lunch is my favorite time because the food is always warm.
After lunch, we have science, which is full of fun experiments.
Last week, we made a small rocket with a plastic bottle.
When the last bell rings, I go to the computer club.
We are making a simple game that helps people learn words.
I feel tired when I get home, but I also feel proud.
` },
{ id: "b-en-l2", lang: "en", kind: "long", title: "How Computers Think", body: `
Computers seem smart, but they only follow instructions.
A person must write every step that the computer will take.
These steps are called a program.
Inside the computer, everything is stored as zeros and ones.
A letter, a picture, and a song are all long lists of numbers.
The processor reads the numbers and does simple math very quickly.
It can do billions of small steps in a single second.
That is why a computer can play a video and check spelling at the same time.
However, if a program has a mistake, the computer will not notice it.
It will simply follow the wrong step again and again.
So programmers test their code carefully and fix every error they find.
` },
{ id: "b-en-l3", lang: "en", kind: "long", title: "A Walk in the Park", body: `
On Saturday morning, my family went for a walk in the park.
The air was cool, and the trees were turning red and yellow.
My little sister ran ahead to look at the ducks on the pond.
An old man was feeding the birds with small pieces of bread.
We sat on a bench and shared some apples and warm tea.
A group of children were flying a kite near the hill.
The wind was strong, so the kite rose high into the sky.
My father told us a story about the park when he was young.
He said there was only a small field and no pond at that time.
We walked home slowly, talking and laughing all the way.
It was a simple day, but I will remember it for a long time.
` },
{ id: "b-en-l4", lang: "en", kind: "long", title: "Staying Safe Online", body: `
The internet is a great place to learn and to make friends.
But we need to be careful, just like we are on the street.
First, keep your personal information to yourself.
Do not post your phone number or home address online.
Second, use strong passwords and keep them secret.
A good password is long and hard for others to guess.
Third, think before you click on a link from a stranger.
Some messages try to trick you into giving away your data.
Finally, be kind when you write comments or messages.
Words on a screen can hurt people as much as spoken words.
If something online makes you uncomfortable, tell an adult you trust.
` },
{ id: "b-en-l5", lang: "en", kind: "long", title: "The Lost Key", body: `
Mina came home from school and reached into her bag.
Her house key was not in the small pocket where she always kept it.
She checked every pocket twice, but the key was gone.
She thought back to each place she had been that day.
In the morning, she had used the key to lock the door.
At lunch, she had opened her bag to take out a book.
After school, she had stopped at the library for a while.
Mina walked back to the library and asked at the front desk.
The librarian smiled and held up a key with a blue ribbon.
Someone had found it under a table and brought it to the desk.
Mina thanked her and decided to tie the key to her bag from now on.
` },

/* ===================== 파이썬 ===================== */
{ id: "b-py-w1", lang: "py", kind: "word", title: "파이썬 명령어", body: `
print
input
int
float
str
len
range
list
type
abs
max
min
sum
round
sorted
append
pop
insert
remove
split
join
upper
lower
strip
replace
count
find
if
elif
else
for
while
break
continue
def
return
import
from
True
False
None
and
or
not
in
is
pass
` },
{ id: "b-py-s1", lang: "py", kind: "short", title: "한 줄 명령", body: `
print("Hello, Python!")
print("안녕하세요")
name = input("이름: ")
age = int(input("나이: "))
print(name, "님 반가워요")
print(3 + 5 * 2)
print(17 // 5, 17 % 5)
x = 10
y = x * 2 + 1
total = a + b + c
average = total / 3
print(f"평균은 {average}점")
print("*" * 10)
print("a", "b", "c", sep="-")
print("끝", end="!")
nums = [3, 1, 4, 1, 5]
nums.append(9)
print(len(nums), max(nums), min(nums))
print(sum(nums))
for i in range(5):
for i in range(1, 11):
while n > 0:
if score >= 90:
elif score >= 80:
else:
def add(a, b):
return a + b
words = text.split()
print(text.upper())
is_even = n % 2 == 0
` },
{ id: "b-py-l1", lang: "py", kind: "long", title: "성적 등급 구하기", body: `
score = int(input("점수를 입력하세요: "))

if score >= 90:
    grade = "A"
elif score >= 80:
    grade = "B"
elif score >= 70:
    grade = "C"
elif score >= 60:
    grade = "D"
else:
    grade = "E"

print("점수:", score)
print("등급:", grade)
` },
{ id: "b-py-l2", lang: "py", kind: "long", title: "구구단 출력하기", body: `
dan = int(input("몇 단을 출력할까요? "))

print(dan, "단")
for i in range(1, 10):
    result = dan * i
    print(dan, "x", i, "=", result)

print("모든 단을 출력합니다.")
for d in range(2, 10):
    for i in range(1, 10):
        print(d * i, end=" ")
    print()
` },
{ id: "b-py-l3", lang: "py", kind: "long", title: "리스트로 평균 구하기", body: `
scores = [85, 92, 78, 64, 99, 71]

total = 0
for s in scores:
    total = total + s

average = total / len(scores)
print("합계:", total)
print("평균:", round(average, 1))
print("최고 점수:", max(scores))
print("최저 점수:", min(scores))

count = 0
for s in scores:
    if s >= average:
        count += 1
print("평균 이상인 사람:", count, "명")
` },
{ id: "b-py-l4", lang: "py", kind: "long", title: "숫자 맞히기 게임", body: `
answer = 37
tries = 0

while True:
    guess = int(input("1부터 100 사이의 수: "))
    tries += 1
    if guess > answer:
        print("더 작은 수입니다.")
    elif guess < answer:
        print("더 큰 수입니다.")
    else:
        print("정답입니다!")
        break

print(tries, "번 만에 맞혔습니다.")
` },
{ id: "b-py-l5", lang: "py", kind: "long", title: "함수로 계산기 만들기", body: `
def add(a, b):
    return a + b

def sub(a, b):
    return a - b

def mul(a, b):
    return a * b

def div(a, b):
    if b == 0:
        return "0으로 나눌 수 없습니다"
    return a / b

x = int(input("첫 번째 수: "))
y = int(input("두 번째 수: "))
print("더하기:", add(x, y))
print("빼기:", sub(x, y))
print("곱하기:", mul(x, y))
print("나누기:", div(x, y))
` },
];
