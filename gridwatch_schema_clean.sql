--
-- PostgreSQL database dump
--


-- Dumped from database version 17.12
-- Dumped by pg_dump version 18.6

-- Started on 2026-12-20 01:48:21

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
-- TOC entry 226 (class 1259 OID 16477)
-- Name: bookmarks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.bookmarks (
    id integer NOT NULL,
    user_id integer NOT NULL,
    tip_id integer NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);
--
-- TOC entry 225 (class 1259 OID 16476)
-- Name: bookmarks_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.bookmarks_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 5002 (class 0 OID 0)
-- Dependencies: 225
-- Name: bookmarks_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.bookmarks_id_seq OWNED BY public.bookmarks.id;


--
-- TOC entry 224 (class 1259 OID 16457)
-- Name: confirmations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.confirmations (
    id integer NOT NULL,
    user_id integer NOT NULL,
    report_id integer NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);
--
-- TOC entry 223 (class 1259 OID 16456)
-- Name: confirmations_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.confirmations_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 5003 (class 0 OID 0)
-- Dependencies: 223
-- Name: confirmations_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.confirmations_id_seq OWNED BY public.confirmations.id;


--
-- TOC entry 228 (class 1259 OID 16503)
-- Name: moderation_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.moderation_logs (
    id integer NOT NULL,
    admin_id integer,
    admin_name character varying(255) NOT NULL,
    report_id integer,
    action character varying(50) NOT NULL,
    reason text,
    previous_state jsonb,
    new_state jsonb,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);
--
-- TOC entry 227 (class 1259 OID 16502)
-- Name: moderation_logs_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.moderation_logs_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 5004 (class 0 OID 0)
-- Dependencies: 227
-- Name: moderation_logs_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.moderation_logs_id_seq OWNED BY public.moderation_logs.id;


--
-- TOC entry 220 (class 1259 OID 16405)
-- Name: outage_reports; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.outage_reports (
    id integer NOT NULL,
    user_id integer,
    area character varying(100) NOT NULL,
    status character varying(30) NOT NULL,
    estimated_duration character varying(100),
    notes text,
    is_verified boolean DEFAULT false,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    is_deleted boolean DEFAULT false NOT NULL,
    deleted_by integer,
    deleted_at timestamp without time zone,
    deletion_reason text,
    CONSTRAINT outage_reports_status_check CHECK (((status)::text = ANY ((ARRAY['Power On'::character varying, 'Outage'::character varying, 'Low Voltage'::character varying])::text[])))
);
--
-- TOC entry 219 (class 1259 OID 16404)
-- Name: outage_reports_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.outage_reports_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 5005 (class 0 OID 0)
-- Dependencies: 219
-- Name: outage_reports_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.outage_reports_id_seq OWNED BY public.outage_reports.id;


--
-- TOC entry 232 (class 1259 OID 16550)
-- Name: safety_tip_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.safety_tip_logs (
    id integer NOT NULL,
    admin_id integer,
    admin_name character varying(255) NOT NULL,
    safety_tip_id integer,
    action character varying(50) NOT NULL,
    reason text,
    previous_state jsonb,
    new_state jsonb,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);
--
-- TOC entry 231 (class 1259 OID 16549)
-- Name: safety_tip_logs_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.safety_tip_logs_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 5006 (class 0 OID 0)
-- Dependencies: 231
-- Name: safety_tip_logs_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.safety_tip_logs_id_seq OWNED BY public.safety_tip_logs.id;


--
-- TOC entry 222 (class 1259 OID 16432)
-- Name: safety_tips; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.safety_tips (
    id integer NOT NULL,
    title character varying(150) NOT NULL,
    category character varying(100) NOT NULL,
    content text NOT NULL,
    created_by integer,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    is_deleted boolean DEFAULT false NOT NULL,
    updated_at timestamp without time zone,
    updated_by integer,
    deleted_at timestamp without time zone,
    deleted_by integer,
    deletion_reason text
);
--
-- TOC entry 221 (class 1259 OID 16431)
-- Name: safety_tips_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.safety_tips_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 5007 (class 0 OID 0)
-- Dependencies: 221
-- Name: safety_tips_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.safety_tips_id_seq OWNED BY public.safety_tips.id;


--
-- TOC entry 230 (class 1259 OID 16524)
-- Name: user_management_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_management_logs (
    id integer NOT NULL,
    admin_id integer,
    admin_name character varying(255) NOT NULL,
    target_user_id integer,
    target_user_name character varying(255) NOT NULL,
    action character varying(50) NOT NULL,
    reason text,
    previous_state jsonb,
    new_state jsonb,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);
--
-- TOC entry 229 (class 1259 OID 16523)
-- Name: user_management_logs_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.user_management_logs_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 5008 (class 0 OID 0)
-- Dependencies: 229
-- Name: user_management_logs_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.user_management_logs_id_seq OWNED BY public.user_management_logs.id;


--
-- TOC entry 218 (class 1259 OID 16391)
-- Name: users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.users (
    id integer NOT NULL,
    full_name character varying(100) NOT NULL,
    email character varying(150) NOT NULL,
    password_hash text NOT NULL,
    city character varying(100),
    neighborhood character varying(100),
    backup_setup character varying(100),
    role character varying(20) DEFAULT 'user'::character varying,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    is_suspended boolean DEFAULT false NOT NULL,
    suspended_by integer,
    suspended_at timestamp without time zone,
    suspension_reason text,
    CONSTRAINT users_role_check CHECK (((role)::text = ANY ((ARRAY['user'::character varying, 'admin'::character varying])::text[])))
);
--
-- TOC entry 217 (class 1259 OID 16390)
-- Name: users_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.users_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 5009 (class 0 OID 0)
-- Dependencies: 217
-- Name: users_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.users_id_seq OWNED BY public.users.id;


--
-- TOC entry 4790 (class 2604 OID 16480)
-- Name: bookmarks id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bookmarks ALTER COLUMN id SET DEFAULT nextval('public.bookmarks_id_seq'::regclass);


--
-- TOC entry 4788 (class 2604 OID 16460)
-- Name: confirmations id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.confirmations ALTER COLUMN id SET DEFAULT nextval('public.confirmations_id_seq'::regclass);


--
-- TOC entry 4792 (class 2604 OID 16506)
-- Name: moderation_logs id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.moderation_logs ALTER COLUMN id SET DEFAULT nextval('public.moderation_logs_id_seq'::regclass);


--
-- TOC entry 4781 (class 2604 OID 16408)
-- Name: outage_reports id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.outage_reports ALTER COLUMN id SET DEFAULT nextval('public.outage_reports_id_seq'::regclass);


--
-- TOC entry 4796 (class 2604 OID 16553)
-- Name: safety_tip_logs id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.safety_tip_logs ALTER COLUMN id SET DEFAULT nextval('public.safety_tip_logs_id_seq'::regclass);


--
-- TOC entry 4785 (class 2604 OID 16435)
-- Name: safety_tips id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.safety_tips ALTER COLUMN id SET DEFAULT nextval('public.safety_tips_id_seq'::regclass);


--
-- TOC entry 4794 (class 2604 OID 16527)
-- Name: user_management_logs id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_management_logs ALTER COLUMN id SET DEFAULT nextval('public.user_management_logs_id_seq'::regclass);


--
-- TOC entry 4777 (class 2604 OID 16394)
-- Name: users id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users ALTER COLUMN id SET DEFAULT nextval('public.users_id_seq'::regclass);


--
-- TOC entry 4813 (class 2606 OID 16483)
-- Name: bookmarks bookmarks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bookmarks
    ADD CONSTRAINT bookmarks_pkey PRIMARY KEY (id);


--
-- TOC entry 4815 (class 2606 OID 16485)
-- Name: bookmarks bookmarks_user_id_tip_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bookmarks
    ADD CONSTRAINT bookmarks_user_id_tip_id_key UNIQUE (user_id, tip_id);


--
-- TOC entry 4809 (class 2606 OID 16463)
-- Name: confirmations confirmations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.confirmations
    ADD CONSTRAINT confirmations_pkey PRIMARY KEY (id);


--
-- TOC entry 4811 (class 2606 OID 16465)
-- Name: confirmations confirmations_user_id_report_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.confirmations
    ADD CONSTRAINT confirmations_user_id_report_id_key UNIQUE (user_id, report_id);


--
-- TOC entry 4818 (class 2606 OID 16511)
-- Name: moderation_logs moderation_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.moderation_logs
    ADD CONSTRAINT moderation_logs_pkey PRIMARY KEY (id);


--
-- TOC entry 4805 (class 2606 OID 16415)
-- Name: outage_reports outage_reports_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.outage_reports
    ADD CONSTRAINT outage_reports_pkey PRIMARY KEY (id);


--
-- TOC entry 4822 (class 2606 OID 16558)
-- Name: safety_tip_logs safety_tip_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.safety_tip_logs
    ADD CONSTRAINT safety_tip_logs_pkey PRIMARY KEY (id);


--
-- TOC entry 4807 (class 2606 OID 16440)
-- Name: safety_tips safety_tips_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.safety_tips
    ADD CONSTRAINT safety_tips_pkey PRIMARY KEY (id);


--
-- TOC entry 4820 (class 2606 OID 16532)
-- Name: user_management_logs user_management_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_management_logs
    ADD CONSTRAINT user_management_logs_pkey PRIMARY KEY (id);


--
-- TOC entry 4801 (class 2606 OID 16403)
-- Name: users users_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_email_key UNIQUE (email);


--
-- TOC entry 4803 (class 2606 OID 16401)
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- TOC entry 4816 (class 1259 OID 24730)
-- Name: bookmarks_user_tip_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX bookmarks_user_tip_unique ON public.bookmarks USING btree (user_id, tip_id);


--
-- TOC entry 4831 (class 2606 OID 16491)
-- Name: bookmarks bookmarks_tip_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bookmarks
    ADD CONSTRAINT bookmarks_tip_id_fkey FOREIGN KEY (tip_id) REFERENCES public.safety_tips(id) ON DELETE CASCADE;


--
-- TOC entry 4832 (class 2606 OID 16486)
-- Name: bookmarks bookmarks_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bookmarks
    ADD CONSTRAINT bookmarks_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- TOC entry 4829 (class 2606 OID 16471)
-- Name: confirmations confirmations_report_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.confirmations
    ADD CONSTRAINT confirmations_report_id_fkey FOREIGN KEY (report_id) REFERENCES public.outage_reports(id) ON DELETE CASCADE;


--
-- TOC entry 4830 (class 2606 OID 16466)
-- Name: confirmations confirmations_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.confirmations
    ADD CONSTRAINT confirmations_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- TOC entry 4833 (class 2606 OID 16512)
-- Name: moderation_logs moderation_logs_admin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.moderation_logs
    ADD CONSTRAINT moderation_logs_admin_id_fkey FOREIGN KEY (admin_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- TOC entry 4824 (class 2606 OID 16497)
-- Name: outage_reports outage_reports_deleted_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.outage_reports
    ADD CONSTRAINT outage_reports_deleted_by_fkey FOREIGN KEY (deleted_by) REFERENCES public.users(id);


--
-- TOC entry 4825 (class 2606 OID 16416)
-- Name: outage_reports outage_reports_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.outage_reports
    ADD CONSTRAINT outage_reports_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- TOC entry 4835 (class 2606 OID 16559)
-- Name: safety_tip_logs safety_tip_logs_admin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.safety_tip_logs
    ADD CONSTRAINT safety_tip_logs_admin_id_fkey FOREIGN KEY (admin_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- TOC entry 4826 (class 2606 OID 16441)
-- Name: safety_tips safety_tips_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.safety_tips
    ADD CONSTRAINT safety_tips_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id);


--
-- TOC entry 4827 (class 2606 OID 16544)
-- Name: safety_tips safety_tips_deleted_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.safety_tips
    ADD CONSTRAINT safety_tips_deleted_by_fkey FOREIGN KEY (deleted_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- TOC entry 4828 (class 2606 OID 16539)
-- Name: safety_tips safety_tips_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.safety_tips
    ADD CONSTRAINT safety_tips_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- TOC entry 4834 (class 2606 OID 16533)
-- Name: user_management_logs user_management_logs_admin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_management_logs
    ADD CONSTRAINT user_management_logs_admin_id_fkey FOREIGN KEY (admin_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- TOC entry 4823 (class 2606 OID 16518)
-- Name: users users_suspended_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_suspended_by_fkey FOREIGN KEY (suspended_by) REFERENCES public.users(id) ON DELETE SET NULL;


-- Completed on 2026-12-20 01:48:21

--
-- PostgreSQL database dump complete
--


