--
-- PostgreSQL database dump
--

\restrict w8bjBsJUY3o8ewD9mtJLYBF76lEHJ0KazTMtTPt87lxh6Spok4xQbgwUPASesKq

-- Dumped from database version 18.4
-- Dumped by pg_dump version 18.4

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: users; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.users (
    id integer NOT NULL,
    name character varying(100) NOT NULL,
    email character varying(150) NOT NULL,
    password character varying(255) NOT NULL,
    company character varying(150),
    role character varying(30) DEFAULT 'demo'::character varying,
    account_type character varying(20) DEFAULT 'demo'::character varying,
    expires_at timestamp without time zone,
    is_active boolean DEFAULT true,
    created_at timestamp without time zone DEFAULT now(),
    last_login timestamp without time zone
);


ALTER TABLE public.users OWNER TO postgres;

--
-- Name: users_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.users_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.users_id_seq OWNER TO postgres;

--
-- Name: users_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.users_id_seq OWNED BY public.users.id;


--
-- Name: users id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users ALTER COLUMN id SET DEFAULT nextval('public.users_id_seq'::regclass);


--
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.users (id, name, email, password, company, role, account_type, expires_at, is_active, created_at, last_login) FROM stdin;
2	Another Test	test2@example.com	$2b$10$cWDNV/0OfS2LVaIDsXQ9p.SuAsNsfMG7rh.HSsWPeRyEctxyyJ2py	Acme	demo	demo	2026-06-14 18:25:21.63	t	2026-06-11 18:25:21.658809	\N
3	Aditya	adraj48@gmail.com	$2b$10$1q4GN/ceMCEiU/u/rr1DmeWvEG0Vs0X5dV35KC.pdJUykxB0VauiO	Resurgent	demo	full	\N	t	2026-06-12 10:44:44.929316	\N
4	Aditya Kumar	Demo@test.com	$2b$10$BpO7xFLP7B.S1z7kxvfi0ufjonyBHfJ44rojai27NkelNma9RjWLq	dmjvdj	demo	demo	2026-06-14 10:53:46.728	t	2026-06-12 10:53:46.762948	\N
1	Test Demo Client	demo@test.com	$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi	Test Company	demo	demo	2026-06-13 18:13:20.333889	t	2026-06-11 18:13:20.333889	2026-06-12 11:06:08.342258
5	Aditya Kumar	aditya.kumar@resurgentindia.com	$2b$10$TW/VzPwMd.5KuD8bBo3jO.59.UAKC9Jys8sCDb9gVaC1.TILwvwXe	Resurgent India	admin	full	\N	t	2026-06-12 11:05:22.914127	2026-06-15 11:08:35.158647
6	SBI	SBI@test.com	$2b$10$bmfpBY8in/Veo8poYde24OMPYQm0GHR6ikcgaSePGOxiOAhoQz9Mm	State Bank of India 	client	demo	2026-06-17 09:33:03.08414	t	2026-06-12 12:48:26.876067	2026-06-15 11:31:56.916536
\.


--
-- Name: users_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.users_id_seq', 6, true);


--
-- Name: users users_email_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_email_key UNIQUE (email);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- PostgreSQL database dump complete
--

\unrestrict w8bjBsJUY3o8ewD9mtJLYBF76lEHJ0KazTMtTPt87lxh6Spok4xQbgwUPASesKq

